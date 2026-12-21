import random
from typing import Optional, Literal
from datetime import datetime, timedelta, timezone
from pydantic import BaseModel, Field, ConfigDict
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, case
from sqlalchemy.exc import IntegrityError
from app.core.question_bank import QuestionWrite, image_ref, apply_image
from app.core.active_catalog import available_exam, ORIGINAL_MAX_REFERENCE
from app.core.question_translations import translated_fields

from app.core.database import get_db
from app.core.exam_catalog import exam_name
from app.core.security import get_current_user, has_active_premium
from app.models.models import User, Question, Exam, ExamQuestion, TestResult

router = APIRouter(prefix="/api/v1/admin", tags=["Admin"])

def to_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """Normaliza cualquier datetime de SQLite a UTC con zona horaria para evitar TypeError."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)

async def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acceso restringido a administradores",
        )
    return current_user

class UserAdminUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    license_class: Optional[Literal["Clase B", "Clase C"]] = None
    is_premium: Optional[bool] = None
    is_admin: Optional[bool] = None
    premium_until: Optional[str] = None
    add_days: Optional[int] = Field(default=None, ge=1, le=3650)

@router.get("/summary")
async def get_admin_summary(
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    total_users = await db.scalar(select(func.count()).select_from(User)) or 0
    premium_users = await db.scalar(select(func.count()).select_from(User).where(
        User.is_premium.is_(True),
        (User.premium_until.is_(None)) | (User.premium_until > datetime.now(timezone.utc))
    )) or 0
    total_questions = await db.scalar(select(func.count()).select_from(Question).where(Question.is_active.is_(True))) or 0
    total_exams = await db.scalar(select(func.count()).select_from(Exam).where(available_exam())) or 0
    total_results = await db.scalar(select(func.count()).select_from(TestResult)) or 0

    passed_results = await db.scalar(
        select(func.count()).select_from(TestResult).where(TestResult.total_preguntas > 0,
            (TestResult.total_preguntas - TestResult.correctas) <= case((TestResult.total_preguntas <= 15, 1), else_=2))
    ) or 0
    tasa_aprobacion = round((passed_results / total_results) * 100) if total_results > 0 else 0

    cat_query = await db.execute(
        select(Question.categoria, func.count(Question.id)).where(Question.is_active.is_(True)).group_by(Question.categoria)
    )
    categorias_dist = [{"categoria": cat, "total": cnt} for cat, cnt in cat_query.all()]

    return {
        "total_users": total_users,
        "premium_users": premium_users,
        "total_questions": total_questions,
        "total_exams": total_exams,
        "total_results": total_results,
        "tasa_aprobacion": tasa_aprobacion,
        "categorias_dist": categorias_dist,
    }

@router.get("/users")
async def list_users_admin(
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    users = result.scalars().all()

    now = datetime.now(timezone.utc)
    user_list = []

    for u in users:
        dias_restantes = 0
        premium_activo = False
        exp_date = to_utc(u.premium_until)
        created_date = to_utc(u.created_at)

        if u.is_premium:
            if exp_date:
                diff = (exp_date - now).total_seconds()
                if diff > 0:
                    dias_restantes = int(diff // 86400) + 1
                    premium_activo = True
            else:
                premium_activo = True
                dias_restantes = 365

        user_list.append({
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "license_class": u.license_class or "Clase B",
            "is_admin": bool(u.is_admin),
            "is_premium": premium_activo,
            "premium_until": exp_date.isoformat() if exp_date else None,
            "dias_restantes": dias_restantes,
            "created_at": created_date.isoformat() if created_date else None,
        })

    return user_list

@router.patch("/users/{user_id}")
async def update_user_admin(
    user_id: str,
    payload: UserAdminUpdate,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    if payload.is_admin is False and user.is_admin and (user.id == admin.id or user.username.lower() == "admin"):
        raise HTTPException(status_code=400, detail="No puedes quitar este rol de administrador")
    if payload.license_class is not None:
        user.license_class = payload.license_class
    if payload.is_admin is not None:
        user.is_admin = payload.is_admin

    now = datetime.now(timezone.utc)
    current_exp = to_utc(user.premium_until)

    if payload.add_days is not None:
        if not (user.is_premium and current_exp is None):
            base = current_exp if (user.is_premium and current_exp and current_exp > now) else now
            user.premium_until = base + timedelta(days=payload.add_days)
            user.is_premium = True

    if payload.is_premium is not None:
        was_active = has_active_premium(user)
        user.is_premium = payload.is_premium
        if not payload.is_premium:
            user.premium_until = None
        elif payload.add_days is None and not was_active:
            user.premium_until = now + timedelta(days=30)

    if payload.premium_until is not None:
        if payload.premium_until == "":
            user.premium_until = None
            user.is_premium = False
        else:
            try:
                parsed = to_utc(datetime.fromisoformat(payload.premium_until.replace("Z", "+00:00")))
                user.premium_until = parsed
                user.is_premium = parsed > now
            except ValueError:
                raise HTTPException(status_code=422, detail="Fecha Premium no válida")

    await db.commit()
    await db.refresh(user)

    return {"message": "Usuario actualizado exitosamente"}

@router.delete("/users/{user_id}")
async def delete_user_admin(
    user_id: str,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="No puedes eliminar tu propia cuenta de administrador")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    if user.is_admin and user.username.lower() == "admin":
        raise HTTPException(status_code=400, detail="No puedes eliminar el administrador local")
    await db.delete(user)
    await db.commit()
    return {"message": "Usuario eliminado correctamente"}

@router.post("/tests/generate")
async def generate_bulk_exams(
    clase_licencia: str = "Clase B",
    categoria: Optional[str] = "Mixto",
    num_questions: int = 35,
    cantidad: int = 1,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    if clase_licencia not in ("Clase B", "Clase C") or not 10 <= num_questions <= 35:
        raise HTTPException(status_code=400, detail="Selecciona una licencia válida y entre 10 y 35 preguntas")
    stmt = select(Question).where(Question.is_active.is_(True), Question.clase_licencia.contains(clase_licencia))
    if categoria and categoria != "Mixto":
        stmt = stmt.where(Question.categoria == categoria)

    result = await db.execute(stmt)
    matching_questions = result.scalars().all()

    if len(matching_questions) < num_questions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Hay {len(matching_questions)} preguntas disponibles. Reduce el número de preguntas por examen.",
        )

    cantidad = max(1, min(cantidad, 25))
    created = []

    for _ in range(cantidad):
        names = set((await db.scalars(select(Exam.nombre).where(
            Exam.clase_licencia == clase_licencia, Exam.categoria == (categoria or "Mixto")
        ))).all())
        next_number = 21
        while exam_name(next_number, clase_licencia, categoria or "Mixto") in names:
            next_number += 1

        selected_qs = random.sample(matching_questions, num_questions)

        new_exam = Exam(
            nombre=exam_name(next_number, clase_licencia, categoria or "Mixto"),
            clase_licencia=clase_licencia,
            categoria=categoria or "Mixto",
            is_free=False,
        )
        db.add(new_exam)
        await db.flush()

        for q in selected_qs:
            db.add(ExamQuestion(exam_id=new_exam.id, question_id=q.id))

        created.append(new_exam.nombre)

    await db.commit()
    return {
        "message": f"¡Éxito! Se generaron {len(created)} examen(es) de {num_questions} preguntas.",
        "examenes": created,
    }

@router.get("/questions")
async def list_questions_admin(
    categoria: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    # Number the full catalog before applying filters or pagination.
    catalog = select(
        Question.id.label("question_id"),
        func.row_number().over(order_by=Question.nro_pregunta).label("catalog_number"),
    ).where(Question.is_active.is_(True)).subquery()
    stmt = select(Question, catalog.c.catalog_number).join(catalog, catalog.c.question_id == Question.id)
    if categoria and categoria != "Todas":
        stmt = stmt.where(Question.categoria == categoria)
    if search and search.strip():
        query = search.strip()
        reference = query[4:].strip() if query.lower().startswith("ref:") else ""
        if reference.isascii() and reference.isdecimal() and len(reference) <= 9:
            stmt = stmt.where(Question.nro_pregunta == int(reference))
        elif query.isascii() and query.isdecimal() and len(query) <= 9:
            stmt = stmt.where(catalog.c.catalog_number == int(query))
        else:
            stmt = stmt.where(Question.texto.contains(query) | Question.texto_en.contains(query))

    result = await db.execute(stmt.order_by(Question.nro_pregunta).offset(max(0, offset)).limit(max(1, min(limit, 100))))
    return [
        {
            "id": q.id,
            "nro": q.nro_pregunta,
            "catalog_number": catalog_number,
            "texto": q.texto,
            **translated_fields(q),
            "categoria": q.categoria,
            "clase_licencia": q.clase_licencia,
            "alternativas": q.alternativas,
            "respuestas_correctas": q.respuestas_correctas,
            "explicacion": q.explicacion,
            "image_ref": image_ref(q),
        }
        for q, catalog_number in result.all()
    ]


@router.post("/questions", status_code=201)
async def create_question(
    payload: QuestionWrite,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    if payload.image_action != "replace":
        raise HTTPException(status_code=422, detail="An illustration is required for each new question.")
    number = max(ORIGINAL_MAX_REFERENCE, (await db.scalar(select(func.max(Question.nro_pregunta)))) or 0)
    question = Question(nro_pregunta=number + 1, is_active=True, **payload.fields())
    db.add(question)
    apply_image(db, question, payload)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Another question was created. Please retry.")
    return {"id": question.id, "nro": question.nro_pregunta}


@router.put("/questions/{question_id}")
async def update_question(
    question_id: int,
    payload: QuestionWrite,
    admin: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    question = await db.get(Question, question_id)
    if question is None:
        raise HTTPException(status_code=404, detail="Pregunta no encontrada")
    if payload.image_action == "remove" or (payload.image_action == "keep" and not question.is_active):
        raise HTTPException(status_code=422, detail="An active question must have an illustration. Upload a replacement image.")
    fields = payload.fields()
    if set(payload.clases) != set(question.clase_licencia.split(", ")) or payload.categoria != question.categoria:
        exams = (await db.scalars(select(Exam).join(ExamQuestion)
                                  .where(ExamQuestion.question_id == question.id))).all()
        if any(exam.clase_licencia not in payload.clases or (
            exam.categoria not in ("Mixto", "Express (10 Preguntas)", "Errores", payload.categoria)
        ) for exam in exams):
            raise HTTPException(status_code=409, detail="This change conflicts with existing exams. Keep their category and license classes or create a new question.")
    for key, value in fields.items():
        setattr(question, key, value)
    apply_image(db, question, payload)
    question.is_active = True
    await db.commit()
    return {"id": question.id, "nro": question.nro_pregunta}

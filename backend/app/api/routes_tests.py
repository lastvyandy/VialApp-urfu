import random
from typing import Optional, List, Literal
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_, and_, not_
from sqlalchemy.orm import selectinload, load_only

from app.core.database import get_db
from app.core.security import get_current_user, has_active_premium
from app.core.scoring import passed_exam
from app.core.question_bank import image_ref, question_revision
from app.core.active_catalog import available_exam
from app.core.progress import latest_mistakes
from app.models.models import User, Exam, ExamQuestion, Question, TestResult, QuestionImage
from app.schemas.schemas import ExamListItem, SubmitTestRequest

router = APIRouter(prefix="/api/v1/tests", tags=["Tests & Exams"])


def can_access_exam(exam: Exam, user: User) -> bool:
    owner = getattr(exam, 'owner_id', None)
    if owner is not None and owner != user.id:
        return False
    return bool(exam.is_free or user.is_admin or has_active_premium(user))


def require_exam_access(exam: Exam, user: User):
    if exam.owner_id is not None and exam.owner_id != user.id:
        raise HTTPException(status_code=404, detail="Examen no encontrado")
    if not can_access_exam(exam, user):
        raise HTTPException(status_code=403, detail="Este examen requiere acceso Premium")


@router.get("/", response_model=List[ExamListItem])
async def list_tests(
    clase_licencia: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    counts = select(ExamQuestion.exam_id, func.count(ExamQuestion.id).label('total')).group_by(ExamQuestion.exam_id).subquery()
    stmt = select(Exam, func.coalesce(counts.c.total, 0)).outerjoin(counts, counts.c.exam_id == Exam.id)
    previous = select(TestResult.test_id).where(TestResult.user_id == current_user.id)
    quick = or_(Exam.categoria == "Express (10 Preguntas)", Exam.nombre.startswith("Práctica - "))
    stmt = stmt.where(available_exam(), or_(
        Exam.owner_id == current_user.id,
        and_(Exam.owner_id.is_(None), or_(not_(quick), Exam.id.in_(previous)))
    ))
    if clase_licencia:
        stmt = stmt.where(Exam.clase_licencia == clase_licencia)

    result = await db.execute(stmt.order_by(Exam.id))
    exams = result.all()

    res_stmt = select(TestResult).options(load_only(
        TestResult.id, TestResult.test_id, TestResult.correctas,
        TestResult.total_preguntas, TestResult.puntaje, TestResult.fecha,
    )).where(TestResult.user_id == current_user.id).order_by(TestResult.fecha.desc(), TestResult.id.desc())
    res_query = await db.execute(res_stmt)
    user_results = res_query.scalars().all()

    latest_by_exam = {}
    for r in user_results:
        if r.test_id not in latest_by_exam:
            latest_by_exam[r.test_id] = r

    items = []
    for ex, total in exams:
        prev = latest_by_exam.get(ex.id)
        items.append(
            ExamListItem(
                id=ex.id,
                nombre=ex.nombre,
                clase_licencia=ex.clase_licencia,
                categoria=ex.categoria,
                total_preguntas=total,
                is_free=ex.is_free,
                can_access=can_access_exam(ex, current_user),
                last_passed=passed_exam(prev.correctas, prev.total_preguntas) if prev else None,
                completado=prev is not None,
                ultimo_puntaje=prev.puntaje if prev else None,
                last_result_id=prev.id if prev else None,
            )
        )
    return items

@router.post("/quick")
async def create_quick_exam(
    clase_licencia: str = "Clase B",
    categoria: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Crea una práctica de hasta 10 preguntas, opcionalmente por categoría."""
    if clase_licencia not in ("Clase B", "Clase C"):
        raise HTTPException(status_code=400, detail="Clase de licencia no válida")
    stmt = select(Question).where(Question.is_active.is_(True), Question.clase_licencia.contains(clase_licencia))
    if categoria is not None:
        stmt = stmt.where(Question.categoria == categoria)
    result = await db.execute(stmt)
    matching_questions = result.scalars().all()

    if not matching_questions or (categoria is None and len(matching_questions) < 10):
        raise HTTPException(status_code=400, detail="No hay suficientes preguntas disponibles")

    selected = random.sample(matching_questions, min(10, len(matching_questions)))

    count = await db.scalar(
        select(func.count()).select_from(Exam).where(Exam.nombre.like(f"Simulacro Express #% - {clase_licencia}"))
    ) or 0

    exam = Exam(
        nombre=(f"Práctica - {categoria} - {clase_licencia}" if categoria else f"Simulacro Express #{count + 1} - {clase_licencia}"),
        clase_licencia=clase_licencia,
        categoria=categoria or "Express (10 Preguntas)",
        is_free=True,
        owner_id=current_user.id,
    )
    db.add(exam)
    await db.flush()

    for q in selected:
        db.add(ExamQuestion(exam_id=exam.id, question_id=q.id))

    await db.commit()
    await db.refresh(exam)
    return {"id": exam.id, "nombre": exam.nombre}

@router.post("/mistakes")
async def create_mistake_practice(
    clase_licencia: Literal["Clase B", "Clase C"] = "Clase B",
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    history = (await db.scalars(select(TestResult).join(Exam).where(
        TestResult.user_id == current_user.id, Exam.clase_licencia == clase_licencia
    ).order_by(TestResult.fecha.desc(), TestResult.id.desc()))).all()
    ids = latest_mistakes(history)
    questions = (await db.scalars(select(Question).where(
        Question.is_active.is_(True), Question.id.in_(ids), Question.clase_licencia.contains(clase_licencia)
    ))).all()
    if not questions:
        raise HTTPException(status_code=400, detail="No pending mistakes for this license class")
    selected = random.sample(questions, min(10, len(questions)))
    exam = Exam(nombre=f"Práctica - Errores - {clase_licencia}",
                clase_licencia=clase_licencia, categoria="Errores",
                is_free=True, owner_id=current_user.id)
    db.add(exam)
    await db.flush()
    db.add_all([ExamQuestion(exam_id=exam.id, question_id=q.id) for q in selected])
    await db.commit()
    return {"id": exam.id, "nombre": exam.nombre}


@router.get("/images/{image_id}")
async def get_question_image(image_id: str, db: AsyncSession = Depends(get_db)):
    image = await db.get(QuestionImage, image_id)
    if not image:
        raise HTTPException(status_code=404, detail="Image not found")
    return Response(content=image.data, media_type=image.mime,
                    headers={"Cache-Control": "public, max-age=31536000, immutable",
                             "X-Content-Type-Options": "nosniff"})


@router.get("/{test_id}")
async def get_test_detail(
    test_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    mode: Literal["exam", "study"] = "exam",
):
    stmt = (
        select(Exam)
        .where(Exam.id == test_id)
        .options(selectinload(Exam.exam_questions).selectinload(ExamQuestion.question))
    )
    result = await db.execute(stmt)
    exam = result.scalar_one_or_none()

    if not exam:
        raise HTTPException(status_code=404, detail="Examen no encontrado")
    require_exam_access(exam, current_user)
    if not exam.exam_questions or any(not link.question or not link.question.is_active for link in exam.exam_questions):
        raise HTTPException(status_code=409, detail="This exam is archived because some questions are no longer available. Choose another exam.")

    questions_out = []
    for eq in exam.exam_questions:
        q = eq.question
        if not q:
            continue
        questions_out.append({
            "id": q.id,
            "nro_pregunta": q.nro_pregunta,
            "image_ref": image_ref(q),
            "revision": question_revision(q),
            "texto": q.texto,
            "texto_en": q.texto_en,
            "alternativas_en": q.alternativas_en,
            "alternativas": q.alternativas,
            "categoria": q.categoria,
            "clase_licencia": q.clase_licencia,
            "is_multiple": len(q.respuestas_correctas) > 1,
            **({"correct_answers": q.respuestas_correctas, "explicacion": q.explicacion, "explicacion_en": q.explicacion_en}
               if mode == "study" else {}),
        })

    return {
        "id": exam.id,
        "nombre": exam.nombre,
        "clase_licencia": exam.clase_licencia,
        "categoria": exam.categoria,
        "questions": questions_out,
    }

@router.post("/{test_id}/submit")
async def submit_test(
    test_id: int,
    payload: SubmitTestRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Exam)
        .where(Exam.id == test_id)
        .options(selectinload(Exam.exam_questions).selectinload(ExamQuestion.question))
    )
    result = await db.execute(stmt)
    exam = result.scalar_one_or_none()

    if not exam:
        raise HTTPException(status_code=404, detail="Examen no encontrado")
    require_exam_access(exam, current_user)
    if not exam.exam_questions or any(not link.question or not link.question.is_active for link in exam.exam_questions):
        raise HTTPException(status_code=409, detail="This exam is archived because some questions are no longer available. Choose another exam.")

    answers_map = {item.question_id: sorted(set(item.respuestas)) for item in payload.answers}

    correctas = 0
    detalles = []
    questions = [eq.question for eq in exam.exam_questions if eq.question]
    total_preguntas = len(questions)
    if payload.revisions is not None and payload.revisions != {q.id: question_revision(q) for q in questions}:
        raise HTTPException(status_code=409, detail="Questions have changed. Restart this attempt to use the current version.")

    for q in questions:
        user_ans = answers_map.get(q.id, [])
        correct_ans = sorted(q.respuestas_correctas or [])
        is_correct = (user_ans == correct_ans) and len(user_ans) > 0
        if is_correct:
            correctas += 1

        detalles.append({
            "question_id": q.id,
            "nro_pregunta": q.nro_pregunta,
            "image_ref": image_ref(q),
            "texto_pregunta": q.texto,
            "texto_pregunta_en": q.texto_en,
            "alternativas_en": q.alternativas_en,
            "explicacion_en": q.explicacion_en,
            "alternativas": q.alternativas,
            "categoria": q.categoria,
            "selected_answers": user_ans,
            "correct_answers": correct_ans,
            "is_correct": is_correct,
            "explicacion": q.explicacion,
        })

    puntaje = int((correctas / total_preguntas) * 100) if total_preguntas > 0 else 0

    aprobado = passed_exam(correctas, total_preguntas)

    test_result = TestResult(
        user_id=current_user.id,
        test_id=exam.id,
        correctas=correctas,
        total_preguntas=total_preguntas,
        puntaje=puntaje,
        detalles=detalles,
    )
    db.add(test_result)
    await db.commit()
    await db.refresh(test_result)

    return {
        "test_result_id": test_result.id,
        "test_id": exam.id,
        "nombre_test": exam.nombre,
        "clase_licencia": exam.clase_licencia,
        "correctas": correctas,
        "total_preguntas": total_preguntas,
        "puntaje": puntaje,
        "aprobado": aprobado,
        "resultados": detalles,
    }

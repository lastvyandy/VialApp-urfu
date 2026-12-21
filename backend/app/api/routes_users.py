import secrets
from typing import Literal
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_password_hash, verify_password, create_access_token, get_current_user, has_active_premium
from app.core.scoring import passed_exam
from app.core.progress import calculate_progress, latest_mistakes
from app.core.question_translations import snapshot_translation
from app.core.time import as_utc
from app.models.models import User, TestResult, Exam, Question
from app.schemas.schemas import UserCreate, UserResponse, Token, TestCheckoutRequest

router = APIRouter(prefix="/api/v1/users", tags=["Users & Auth"])

def generate_user_id() -> str:
    return f"usr_{secrets.token_urlsafe(8).replace('-', '').replace('_', '')[:12]}"

@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register_user(user_in: UserCreate, db: AsyncSession = Depends(get_db)):
    email = user_in.email.lower()
    if email in {"admin.vialapp@example.com", "admin@vialapp.test"}:
        raise HTTPException(status_code=400, detail="El correo está reservado")
    result = await db.execute(
        select(User.id).where(or_(func.lower(User.email) == email,
                                  func.lower(User.username) == user_in.username.lower())).limit(1)
    )
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El email o nombre de usuario ya está registrado",
        )

    new_user = User(
        id=generate_user_id(),
        username=user_in.username,
        email=email,
        password_hash=get_password_hash(user_in.password),
        license_class=user_in.license_class or "Clase B",
        is_admin=False,
        is_premium=False,
        premium_until=None,
    )
    db.add(new_user)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="El email o nombre de usuario ya está registrado")
    await db.refresh(new_user)
    return new_user

@router.post("/login", response_model=Token)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    identifier = form_data.username.lower().strip()
    field = User.email if "@" in identifier else User.username
    result = await db.execute(select(User).where(func.lower(field) == identifier))
    matches = result.scalars().all()
    user = next((u for u in matches if u.username == form_data.username.strip()), None)
    if user is None and len(matches) == 1:
        user = matches[0]

    if not user or len(form_data.password.encode("utf-8")) > 72 or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales incorrectas",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(data={"sub": user.id})
    return {"access_token": access_token, "token_type": "bearer"}

@router.get("/me", response_model=UserResponse)
async def read_users_me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user).model_copy(update={"is_premium": has_active_premium(current_user),
                                                                      "demo_checkout_enabled": settings.demo_checkout_available})

TEST_PLAN_DAYS = {"daily": 1, "biweekly": 15, "monthly": 30}


def extend_test_premium(user: User, plan_type: str, now: datetime):
    if user.is_premium and user.premium_until is None:
        return
    expires = user.premium_until
    if expires is not None and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    start = max(now, expires) if user.is_premium and expires is not None else now
    user.premium_until = start + timedelta(days=TEST_PLAN_DAYS[plan_type])
    user.is_premium = True


@router.post("/me/checkout", response_model=UserResponse)
async def test_checkout(
    payload: TestCheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not settings.demo_checkout_available:
        raise HTTPException(status_code=403, detail="Los pagos de prueba no están habilitados")
    if payload.outcome == "declined":
        raise HTTPException(status_code=402, detail="Pago de prueba rechazado")
    extend_test_premium(current_user, payload.plan_type, datetime.now(timezone.utc))
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.get("/me/stats/avanzadas")
async def get_my_advanced_stats(
    days: int = 0,
    license_class: Literal["all", "Clase B", "Clase C"] = "all",
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if days not in (0, 7, 30):
        raise HTTPException(status_code=422, detail="Use 0, 7 or 30 days")
    stmt = select(TestResult).join(Exam).where(TestResult.user_id == current_user.id)
    catalog = select(Question.categoria).where(Question.is_active.is_(True)).distinct()
    if license_class != "all":
        stmt = stmt.where(Exam.clase_licencia == license_class)
        catalog = catalog.where(Question.clase_licencia.contains(license_class))
    history = (await db.scalars(stmt.order_by(TestResult.fecha.desc(), TestResult.id.desc()))).all()
    categories = (await db.scalars(catalog)).all()
    stats = calculate_progress(history, days, datetime.now(timezone.utc), categories)
    mistakes = latest_mistakes(history)
    eligible = select(Question.id).where(Question.is_active.is_(True), Question.id.in_(mistakes))
    if license_class != "all":
        eligible = eligible.where(Question.clase_licencia.contains(license_class))
    stats["mistakes_to_review"] = len((await db.scalars(eligible)).all()) if mistakes else 0
    frequent_ids = [item["question_id"] for item in stats["errores_frecuentes"]]
    # Display the current question reference, never another user's answer details.
    question_rows = (await db.execute(select(Question.id, Question.nro_pregunta, Question.texto, Question.texto_en)
                                     .where(Question.is_active.is_(True), Question.id.in_(frequent_ids)))).all() if frequent_ids else []
    questions = {qid: (number, text, text_en) for qid, number, text, text_en in question_rows}
    stats["errores_frecuentes"] = [
        {**item, "nro": questions[item["question_id"]][0], "texto": questions[item["question_id"]][1], "texto_en": questions[item["question_id"]][2]}
        for item in stats["errores_frecuentes"] if item["question_id"] in questions
    ]
    return stats


@router.get("/me/tests")
async def get_my_test_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(TestResult)
        .where(TestResult.user_id == current_user.id)
        .options(selectinload(TestResult.exam))
        .order_by(TestResult.fecha.desc())
    )
    result = await db.execute(stmt)
    history = result.scalars().all()

    return [
        {
            "id": r.id,
            "test_id": r.test_id,
            "nombre_test": r.exam.nombre if r.exam else f"Examen #{r.test_id}",
            "clase_licencia": r.exam.clase_licencia if r.exam else "Clase B",
            "categoria": r.exam.categoria if r.exam else "Mixto",
            "correctas": r.correctas,
            "total_preguntas": r.total_preguntas,
            "puntaje": r.puntaje,
            "aprobado": passed_exam(r.correctas, r.total_preguntas),
            "fecha": as_utc(r.fecha),
        }
        for r in history
    ]

@router.get("/me/tests/{result_id}")
async def get_my_test_result_detail(
    result_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(TestResult)
        .where(TestResult.id == result_id, TestResult.user_id == current_user.id)
        .options(selectinload(TestResult.exam))
    )
    result = await db.execute(stmt)
    r = result.scalar_one_or_none()
    if not r:
        raise HTTPException(status_code=404, detail="Resultado no encontrado")

    details = [dict(item) for item in (r.detalles or [])]
    legacy_ids = {item["question_id"] for item in details
                  if not item.get("nro_pregunta") or not item.get("texto_pregunta_en")}
    current = {q.id: q for q in (await db.scalars(select(Question).where(Question.id.in_(legacy_ids)))).all()} if legacy_ids else {}
    for item in details:
        question = current.get(item["question_id"])
        if not item.get("nro_pregunta") and question:
            item["nro_pregunta"] = question.nro_pregunta
        snapshot_translation(item, question)
    return {
        "id": r.id,
        "test_id": r.test_id,
        "nombre_test": r.exam.nombre if r.exam else f"Examen #{r.test_id}",
        "clase_licencia": r.exam.clase_licencia if r.exam else "Clase B",
        "correctas": r.correctas,
        "total_preguntas": r.total_preguntas,
        "puntaje": r.puntaje,
        "fecha": as_utc(r.fecha),
        "aprobado": passed_exam(r.correctas, r.total_preguntas),
        "detalles": details,
    }

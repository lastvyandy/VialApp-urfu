from pathlib import Path
import re
from sqlalchemy import select, insert
from sqlalchemy.orm import selectinload
from app.core.database import async_session
from app.core.exam_catalog import plan_catalog
from app.core.local_admin import ensure_local_admin
from app.core.question_translations import catalog_translations, matches_source
from app.models.models import Question, Exam, ExamQuestion


async def load_questions(db):
    catalog = Path(__file__).resolve().parents[1] / "data" / "questions.sql"
    existing = set((await db.scalars(select(Question.nro_pregunta))).all())
    connection = await db.connection()
    for line in catalog.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("--"):
            continue
        match = re.match(r"INSERT INTO questions \(.*?\) VALUES \((\d+), ", line)
        if not match:
            raise ValueError("Invalid question catalog row")
        number = int(match.group(1))
        if number not in existing:
            await connection.exec_driver_sql(line)
            existing.add(number)
    await db.flush()

    translations = catalog_translations()
    questions = (await db.scalars(select(Question).where(Question.texto_en.is_(None)))).all()
    for question in questions:
        row = translations.get(question.nro_pregunta)
        if matches_source(row, question.texto, question.alternativas, question.explicacion):
            question.texto_en = row["texto_en"]
            question.alternativas_en = row["alternativas_en"]
            question.explicacion_en = row["explicacion_en"]
    await db.flush()


async def ensure_exam_catalog(db):
    questions = (await db.scalars(select(Question).order_by(Question.nro_pregunta))).all()
    existing = (await db.scalars(select(Exam).options(
        selectinload(Exam.exam_questions)
    ).order_by(Exam.id))).all()
    planned, access_updates = plan_catalog(questions, existing)
    for exam, free in access_updates:
        exam.is_free = free

    new_exams = [
        Exam(nombre=name, clase_licencia=license_class, categoria=category, is_free=free)
        for name, license_class, category, free, _ in planned
    ]
    if new_exams:
        db.add_all(new_exams)
        await db.flush()
        links = [
            {"exam_id": exam.id, "question_id": question_id}
            for exam, row in zip(new_exams, planned)
            for question_id in row[4]
        ]
        await db.execute(insert(ExamQuestion), links)


async def seed_database():
    async with async_session() as db:
        await load_questions(db)
        await ensure_exam_catalog(db)
        await ensure_local_admin(db)
        await db.commit()

from sqlalchemy import select, insert
from sqlalchemy.orm import selectinload
from app.core.database import async_session
from app.core.exam_catalog import plan_catalog
from app.core.local_admin import ensure_local_admin
from app.core.question_translations import find_translation, missing_translation_fields, translated_fields
from app.models.models import Question, Exam, ExamQuestion, QuestionImage
from app.core.active_catalog import catalog_rows
from app.core.question_bank import image_ref


async def load_questions(db):
    catalog = catalog_rows()
    existing = set((await db.scalars(select(Question.nro_pregunta))).all())
    connection = await db.connection()
    for number, line in catalog.items():
        if number not in existing:
            await connection.exec_driver_sql(line)
            existing.add(number)
    await db.flush()

    # Existing installs can contain the pre-refactor question bank as well as
    # partially translated rows. Match the original wording before filling gaps.
    questions = (await db.scalars(select(Question))).all()
    uploads = set((await db.scalars(select(QuestionImage.id))).all())
    for question in questions:
        ref = image_ref(question)
        question.is_active = (ref[7:] in uploads if ref and ref.startswith("upload:")
                              else ref != "none" and question.nro_pregunta in catalog)
        source = (question.texto, question.alternativas, question.explicacion)
        row = find_translation(question.nro_pregunta, *source)
        if row is None:
            continue
        updates = missing_translation_fields(*source, translated_fields(question), row)
        for field, value in updates.items():
            setattr(question, field, value)
    await db.flush()


async def ensure_exam_catalog(db):
    questions = (await db.scalars(select(Question).where(Question.is_active.is_(True)).order_by(Question.nro_pregunta))).all()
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

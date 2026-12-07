from pathlib import Path
import re
from sqlalchemy import select, func
from app.core.database import async_session
from app.models.models import Question, Exam, ExamQuestion


async def seed_database():
    async with async_session() as db:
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

        exam_count = await db.scalar(select(func.count()).select_from(Exam))
        if not exam_count:
            for license_class in ("Clase B", "Clase C"):
                questions = (await db.scalars(
                    select(Question)
                    .where(Question.clase_licencia.contains(license_class))
                    .order_by(Question.nro_pregunta)
                    .limit(70)
                )).all()
                for index in range(2):
                    selected = questions[index * 35:(index + 1) * 35]
                    if len(selected) != 35:
                        raise RuntimeError(f"No hay suficientes preguntas para {license_class}")
                    exam = Exam(
                        nombre=f"Ensayo #{index + 1} - {license_class}",
                        clase_licencia=license_class,
                        categoria="Mixto",
                        is_free=index == 0,
                    )
                    db.add(exam)
                    await db.flush()
                    db.add_all([
                        ExamQuestion(exam_id=exam.id, question_id=q.id)
                        for q in selected
                    ])
        await db.commit()

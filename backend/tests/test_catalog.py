import unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import patch

from sqlalchemy import select, func, delete
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.orm import selectinload

from app import seed
from app.core.database import Base
from app.core.scoring import passed_exam
from app.core.security import has_active_premium
from app.api.routes_tests import can_access_exam, create_quick_exam, get_test_detail
from fastapi import HTTPException
from app.models.models import Exam, Question, User


class CatalogTests(unittest.IsolatedAsyncioTestCase):
    async def test_initialization_and_restart(self):
        engine = create_async_engine("sqlite+aiosqlite:///:memory:")
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        try:
            async with engine.begin() as connection:
                await connection.run_sync(Base.metadata.create_all)

            with patch.object(seed, "async_session", sessions):
                await seed.seed_database()
                async with sessions() as db:
                    before = dict((await db.execute(select(Question.nro_pregunta, Question.id))).all())
                    await db.execute(delete(Question).where(Question.nro_pregunta == 417))
                    await db.commit()
                await seed.seed_database()
                await seed.seed_database()
                async with sessions() as db:
                    after = dict((await db.execute(select(Question.nro_pregunta, Question.id))).all())
                    self.assertIn(417, after)
                    self.assertEqual({n: i for n, i in before.items() if n != 417},
                                     {n: i for n, i in after.items() if n != 417})

            async with sessions() as db:
                questions = (await db.scalars(
                    select(Question).order_by(Question.nro_pregunta)
                )).all()
                self.assertEqual(len(questions), 864)
                self.assertEqual(len({q.nro_pregunta for q in questions}), 864)
                self.assertEqual(len({q.categoria for q in questions}), 9)
                self.assertEqual(sum("Clase B" in q.clase_licencia for q in questions), 701)
                self.assertEqual(sum("Clase C" in q.clase_licencia for q in questions), 707)

                checksum = 2166136261
                for char in ",".join(str(q.nro_pregunta) for q in questions):
                    checksum = ((checksum ^ ord(char)) * 16777619) & 0xffffffff
                self.assertEqual(checksum, 2704329343)

                for q in questions:
                    self.assertTrue(q.texto)
                    self.assertIsInstance(q.alternativas, dict)
                    self.assertTrue(q.respuestas_correctas)
                    self.assertTrue(set(q.respuestas_correctas).issubset(q.alternativas))

                exams = (await db.scalars(
                    select(Exam).options(selectinload(Exam.exam_questions))
                )).all()
                self.assertEqual(len(exams), 4)
                self.assertEqual(sum(exam.is_free for exam in exams), 2)
                self.assertTrue(all(len(exam.exam_questions) == 35 for exam in exams))
                self.assertEqual(await db.scalar(select(func.count()).select_from(User)), 0)

                student = SimpleNamespace(is_admin=False, is_premium=False, premium_until=None)
                category = "Normas y Señalización del Tránsito"
                for license_class in ("Clase B", "Clase C"):
                    self.assertEqual(len({q.categoria for q in questions if license_class in q.clase_licencia}), 9)
                    created = await create_quick_exam(license_class, category, student, db)
                    detail = await get_test_detail(created["id"], student, db)
                    self.assertEqual(detail["categoria"], category)
                    self.assertEqual(len(detail["questions"]), 10)
                    self.assertTrue(all(q["categoria"] == category and license_class in q["clase_licencia"] for q in detail["questions"]))
                with self.assertRaises(HTTPException) as error:
                    await create_quick_exam("Clase B", "Unknown category", student, db)
                self.assertEqual(error.exception.status_code, 400)
        finally:
            await engine.dispose()


class ExamRulesTests(unittest.TestCase):
    def test_scoring(self):
        self.assertTrue(passed_exam(33, 35))
        self.assertFalse(passed_exam(32, 35))
        self.assertTrue(passed_exam(9, 10))
        self.assertFalse(passed_exam(8, 10))
        self.assertFalse(passed_exam(0, 0))

    def test_access(self):
        now = datetime.now(timezone.utc)
        free = SimpleNamespace(is_free=True)
        premium = SimpleNamespace(is_free=False)
        student = SimpleNamespace(is_admin=False, is_premium=False, premium_until=None)
        expired = SimpleNamespace(is_admin=False, is_premium=True, premium_until=now - timedelta(days=1))
        active = SimpleNamespace(is_admin=False, is_premium=True, premium_until=(now + timedelta(days=1)).replace(tzinfo=None))
        admin = SimpleNamespace(is_admin=True, is_premium=False, premium_until=None)

        self.assertTrue(can_access_exam(free, student))
        self.assertFalse(can_access_exam(premium, student))
        self.assertFalse(has_active_premium(expired))
        self.assertFalse(can_access_exam(premium, expired))
        self.assertTrue(has_active_premium(active))
        self.assertTrue(can_access_exam(premium, active))
        self.assertTrue(can_access_exam(premium, admin))

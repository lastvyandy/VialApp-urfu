import unittest
from collections import Counter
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
from app.api.routes_tests import can_access_exam, create_quick_exam, get_test_detail, list_tests
from fastapi import HTTPException
from app.models.models import Exam, ExamQuestion, Question, User, TestResult
from app.core.exam_catalog import plan_catalog, exam_name
from app.core.active_catalog import catalog_rows


class CatalogTests(unittest.IsolatedAsyncioTestCase):
    async def test_initialization_and_restart(self):
        engine = create_async_engine("sqlite+aiosqlite:///:memory:")
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        try:
            async with engine.begin() as connection:
                await connection.run_sync(Base.metadata.create_all)

            # Reproduce an installation with the four original exams and a saved result.
            async with sessions() as db:
                await seed.load_questions(db)
                all_questions = (await db.scalars(select(Question).order_by(Question.nro_pregunta))).all()
                fresh, changes = plan_catalog(all_questions, [])
                self.assertEqual(len(fresh), 400)
                self.assertFalse(changes)
                self.assertEqual(sum(row[3] for row in fresh), 60)
                self.assertEqual(sum(len(row[4]) for row in fresh), 5000)
                by_id = {q.id: q for q in all_questions}
                self.assertTrue(all(len({by_id[i].categoria for i in row[4]}) == 9
                                    for row in fresh if row[2] == "Mixto"))

                before = {q.nro_pregunta: q.id for q in all_questions}
                original_exams = []
                for license_class in ("Clase B", "Clase C"):
                    eligible = [q for q in all_questions if license_class in q.clase_licencia]
                    for number in (1, 2):
                        exam = Exam(nombre=exam_name(number, license_class, "Mixto"),
                                    clase_licencia=license_class, categoria="Mixto",
                                    is_free=number == 1)
                        db.add(exam)
                        await db.flush()
                        selected = eligible[(number - 1) * 35:number * 35]
                        ids = [q.id for q in selected]
                        db.add_all([ExamQuestion(exam_id=exam.id, question_id=i) for i in ids])
                        original_exams.append((exam.id, set(ids)))
                self.assertFalse(any(before[417] in ids for _, ids in original_exams))
                await db.execute(delete(Question).where(Question.nro_pregunta == 417))
                user = User(id="catalog-test-user", username="catalog-test", email="catalog@example.com",
                            password_hash="unused", is_admin=False, is_premium=False)
                db.add(user)
                await db.flush()
                result = TestResult(user_id=user.id, test_id=original_exams[0][0],
                                    correctas=33, total_preguntas=35, puntaje=94, detalles=[])
                db.add(result)
                await db.commit()
                result_id = result.id

            with patch.object(seed, "async_session", sessions), patch("app.core.local_admin.settings.LOCAL_ADMIN_ENABLED", False):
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
                self.assertEqual(len(questions), 1295)
                self.assertTrue(all(q.is_active for q in questions))
                self.assertEqual({q.nro_pregunta for q in questions}, set(catalog_rows()))
                self.assertEqual(len({q.nro_pregunta for q in questions}), 1295)
                self.assertEqual(len({q.categoria for q in questions}), 9)
                self.assertEqual(sum("Clase B" in q.clase_licencia for q in questions), 1061)
                self.assertEqual(sum("Clase C" in q.clase_licencia for q in questions), 1062)

                checksum = 2166136261
                for char in ",".join(str(q.nro_pregunta) for q in questions):
                    checksum = ((checksum ^ ord(char)) * 16777619) & 0xffffffff
                self.assertEqual(checksum, 732446317)

                for q in questions:
                    self.assertTrue(q.texto)
                    self.assertIsInstance(q.alternativas, dict)
                    self.assertTrue(q.respuestas_correctas)
                    self.assertTrue(set(q.respuestas_correctas).issubset(q.alternativas))

                exams = (await db.scalars(
                    select(Exam).options(selectinload(Exam.exam_questions))
                )).all()
                self.assertEqual(len(exams), 400)
                self.assertEqual(sum(exam.is_free for exam in exams), 60)
                groups = Counter((exam.clase_licencia, exam.categoria) for exam in exams)
                free = Counter((exam.clase_licencia, exam.categoria) for exam in exams if exam.is_free)
                self.assertEqual(len(groups), 20)
                self.assertEqual(set(groups.values()), {20})
                self.assertEqual(set(free.values()), {3})
                self.assertEqual(sum(len(exam.exam_questions) for exam in exams), 5000)
                questions_by_id = {q.id: q for q in questions}
                signatures = set()
                for exam in exams:
                    ids = [link.question_id for link in exam.exam_questions]
                    size = 35 if exam.categoria == "Mixto" else 10
                    self.assertEqual(len(ids), size)
                    self.assertEqual(len(set(ids)), size)
                    self.assertTrue(all(exam.clase_licencia in questions_by_id[i].clase_licencia for i in ids))
                    self.assertTrue(all(exam.categoria == "Mixto" or questions_by_id[i].categoria == exam.categoria for i in ids))
                    signature = (exam.clase_licencia, exam.categoria, frozenset(ids))
                    self.assertNotIn(signature, signatures)
                    signatures.add(signature)
                for exam_id, ids in original_exams:
                    saved = next(exam for exam in exams if exam.id == exam_id)
                    self.assertEqual({link.question_id for link in saved.exam_questions}, ids)
                self.assertEqual(await db.scalar(select(func.count()).select_from(User)), 1)
                saved_result = await db.get(TestResult, result_id)
                self.assertEqual(saved_result.test_id, original_exams[0][0])
                self.assertEqual(saved_result.puntaje, 94)

                student = await db.get(User, "catalog-test-user")
                catalog = await list_tests("Clase B", student, db)
                self.assertEqual(len(catalog), 200)
                self.assertEqual(sum(item.can_access for item in catalog), 30)
                self.assertEqual(sum(item.completado for item in catalog), 1)
                self.assertTrue(all(item.total_preguntas == (35 if item.categoria == "Mixto" else 10) for item in catalog))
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

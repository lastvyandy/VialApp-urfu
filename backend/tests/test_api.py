import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from app.main import app, initialize_schema
from app.core.database import get_db
from app.core.local_admin import ensure_local_admin
from app.models.models import User, Question, Exam, ExamQuestion


class ApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.engine = create_async_engine("sqlite+aiosqlite:///:memory:")
        self.sessions = async_sessionmaker(self.engine, expire_on_commit=False)
        await initialize_schema(self.engine)
        for setting in [
            patch("app.core.local_admin.settings.ENVIRONMENT", "development"),
            patch("app.core.local_admin.settings.LOCAL_ADMIN_ENABLED", True),
            patch("app.core.local_admin.settings.LOCAL_ADMIN_PASSWORD", "local-coursework-password"),
        ]:
            setting.start()
            self.addCleanup(setting.stop)

        async with self.sessions() as db:
            await ensure_local_admin(db)
            questions = [Question(nro_pregunta=i * 5, texto=f"Question {i}",
                                  alternativas={"A": "One", "B": "Two"},
                                  respuestas_correctas=["A"], explicacion="Explanation",
                                  clase_licencia="Clase B, Clase C",
                                  categoria="Normas y Señalización del Tránsito")
                         for i in range(1, 11)]
            free = Exam(nombre="Free", clase_licencia="Clase B", categoria="Mixto", is_free=True)
            premium = Exam(nombre="Premium", clase_licencia="Clase B", categoria="Mixto", is_free=False)
            db.add_all([*questions, free, premium])
            await db.flush()
            db.add_all([ExamQuestion(exam_id=exam.id, question_id=q.id)
                        for exam in (free, premium) for q in questions])
            self.free_id, self.premium_id = free.id, premium.id
            self.question_ids = [q.id for q in questions]
            db.add(User(id="expired", username="expired", email="expired@example.com",
                        password_hash="unused", is_premium=True,
                        premium_until=datetime.now(timezone.utc) - timedelta(days=1)))
            await db.commit()

        async def override_db():
            async with self.sessions() as session:
                yield session

        app.dependency_overrides[get_db] = override_db
        self.client = AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver")

    async def asyncTearDown(self):
        await self.client.aclose()
        app.dependency_overrides.pop(get_db, None)
        await self.engine.dispose()

    async def login(self, username, password="local-coursework-password"):
        response = await self.client.post("/api/v1/users/login",
                                          data={"username": username, "password": password})
        self.assertEqual(response.status_code, 200, response.text)
        return {"Authorization": "Bearer " + response.json()["access_token"]}

    async def register(self, username, email):
        response = await self.client.post("/api/v1/users/", json={
            "username": username, "email": email, "password": "local-coursework-password",
            "license_class": "Clase B",
        })
        self.assertEqual(response.status_code, 201, response.text)
        return await self.login(username)

    async def test_accounts_and_admin_permissions(self):
        admin = await self.login("admin")
        me = await self.client.get("/api/v1/users/me", headers=admin)
        self.assertEqual(me.status_code, 200, me.text)
        self.assertTrue(me.json()["is_admin"])
        admin_id = me.json()["id"]
        self.assertEqual((await self.client.patch(f"/api/v1/admin/users/{admin_id}",
                         headers=admin, json={"is_admin": False})).status_code, 400)
        summary = await self.client.get("/api/v1/admin/summary", headers=admin)
        self.assertEqual(summary.json()["premium_users"], 0)
        student = await self.register("Student", "Student@example.com")
        self.assertEqual((await self.client.get("/api/v1/admin/users", headers=student)).status_code, 403)
        duplicate = await self.client.post("/api/v1/users/", json={
            "username": "another", "email": "STUDENT@example.com", "password": "local-coursework-password",
        })
        self.assertEqual(duplicate.status_code, 400)
        invalid = await self.client.post("/api/v1/users/", json={
            "username": "newstudent", "email": "other@example.com", "password": "x",
        })
        self.assertEqual(invalid.status_code, 422)
        first = (await self.client.get("/api/v1/admin/questions?limit=3&offset=0", headers=admin)).json()
        second = (await self.client.get("/api/v1/admin/questions?limit=3&offset=3", headers=admin)).json()
        self.assertEqual(len(first), 3)
        self.assertFalse({q["id"] for q in first} & {q["id"] for q in second})
        self.assertEqual([q["catalog_number"] for q in first + second], list(range(1, 7)))
        self.assertEqual([q["nro"] for q in first + second], [5, 10, 15, 20, 25, 30])
        for search in ("3", "ref%3A15", "Question%203"):
            found = await self.client.get(f"/api/v1/admin/questions?search={search}", headers=admin)
            self.assertEqual(found.status_code, 200, found.text)
            self.assertEqual([(q["catalog_number"], q["nro"]) for q in found.json()], [(3, 15)])

    async def test_exam_checkout_history_and_private_practice(self):
        student = await self.register("first", "first@example.com")
        other = await self.register("second", "second@example.com")
        path = f"/api/v1/tests/{self.free_id}"
        exam = await self.client.get(path, headers=student)
        self.assertEqual(exam.status_code, 200)
        self.assertNotIn("correct_answers", exam.json()["questions"][0])
        study = await self.client.get(path + "?mode=study", headers=student)
        self.assertEqual(study.json()["questions"][0]["correct_answers"], ["A"])
        premium_path = f"/api/v1/tests/{self.premium_id}"
        self.assertEqual((await self.client.get(premium_path, headers=student)).status_code, 403)
        checkout = "/api/v1/users/me/checkout"
        self.assertEqual((await self.client.post(checkout, headers=student,
                         json={"plan_type": "daily", "outcome": "declined"})).status_code, 402)
        paid = await self.client.post(checkout, headers=student,
                                     json={"plan_type": "daily", "outcome": "approved"})
        self.assertEqual(paid.status_code, 200, paid.text)
        self.assertTrue(paid.json()["is_premium"])
        self.assertEqual((await self.client.get(premium_path, headers=student)).status_code, 200)
        answers = [{"question_id": q, "respuestas": ["A"]} for q in self.question_ids]
        completed = await self.client.post(path + "/submit", headers=student, json={"answers": answers})
        self.assertEqual(completed.status_code, 200, completed.text)
        result = completed.json()
        self.assertEqual(result["puntaje"], 100)
        self.assertIn("nro_pregunta", result["resultados"][0])
        result_path = f"/api/v1/users/me/tests/{result['test_result_id']}"
        saved = await self.client.get(result_path, headers=student)
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(saved.json()["detalles"][0]["correct_answers"], ["A"])
        self.assertEqual((await self.client.get(result_path, headers=other)).status_code, 404)
        quick = await self.client.post("/api/v1/tests/quick?clase_licencia=Clase%20B", headers=student)
        self.assertEqual(quick.status_code, 200, quick.text)
        quick_id = quick.json()["id"]
        self.assertEqual((await self.client.get(f"/api/v1/tests/{quick_id}", headers=other)).status_code, 404)
        for headers, expected in ((student, True), (other, False)):
            listing = await self.client.get("/api/v1/tests/?clase_licencia=Clase%20B", headers=headers)
            self.assertEqual(listing.status_code, 200)
            self.assertEqual(quick_id in {item["id"] for item in listing.json()}, expected)


class MigrationTests(unittest.IsolatedAsyncioTestCase):
    async def test_existing_exam_table_keeps_records(self):
        engine = create_async_engine("sqlite+aiosqlite:///:memory:")
        try:
            async with engine.begin() as conn:
                await conn.execute(text("CREATE TABLE exams (id INTEGER PRIMARY KEY, nombre VARCHAR(150))"))
                await conn.execute(text("INSERT INTO exams VALUES (1, 'Original exam')"))
            await initialize_schema(engine)
            await initialize_schema(engine)
            async with engine.connect() as conn:
                rows = (await conn.execute(text("SELECT id, nombre, owner_id FROM exams"))).all()
                self.assertEqual(rows, [(1, "Original exam", None)])
        finally:
            await engine.dispose()

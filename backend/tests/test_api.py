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
            questions = [Question(nro_pregunta=i * 5, is_active=True, texto=f"Question {i}",
                                  alternativas={"A": "One", "B": "Two"},
                                  respuestas_correctas=["A"], explicacion="Explanation",
                                  texto_en=f"English question {i}", alternativas_en={"A": "One", "B": "Two"},
                                  explicacion_en="English explanation",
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
        self.assertNotIn("explicacion_en", exam.json()["questions"][0])
        self.assertTrue(exam.json()["questions"][0]["texto_en"])
        study = await self.client.get(path + "?mode=study", headers=student)
        self.assertEqual(study.json()["questions"][0]["correct_answers"], ["A"])
        self.assertEqual(study.json()["questions"][0]["explicacion_en"], "English explanation")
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
        self.assertTrue(saved.json()["detalles"][0]["texto_pregunta_en"])
        self.assertEqual(saved.json()["detalles"][0]["alternativas_en"], {"A": "One", "B": "Two"})
        self.assertEqual((await self.client.get(result_path, headers=other)).status_code, 404)
        quick = await self.client.post("/api/v1/tests/quick?clase_licencia=Clase%20B", headers=student)
        self.assertEqual(quick.status_code, 200, quick.text)
        quick_id = quick.json()["id"]
        self.assertEqual((await self.client.get(f"/api/v1/tests/{quick_id}", headers=other)).status_code, 404)
        for headers, expected in ((student, True), (other, False)):
            listing = await self.client.get("/api/v1/tests/?clase_licencia=Clase%20B", headers=headers)
            self.assertEqual(listing.status_code, 200)
            self.assertEqual(quick_id in {item["id"] for item in listing.json()}, expected)


    async def test_archived_questions_are_not_playable_but_history_survives(self):
        admin = await self.login("admin")
        student = await self.register("archive-test", "archive-test@example.com")
        path = f"/api/v1/tests/{self.free_id}"
        answers = [{"question_id": q, "respuestas": ["B"]} for q in self.question_ids]
        submitted = await self.client.post(path + "/submit", headers=student, json={"answers": answers})
        self.assertEqual(submitted.status_code, 200, submitted.text)
        result_id = submitted.json()["test_result_id"]
        async with self.sessions() as db:
            archived = await db.get(Question, self.question_ids[0])
            archived.is_active = False
            await db.commit()
        listing = (await self.client.get("/api/v1/tests/", headers=student)).json()
        self.assertNotIn(self.free_id, {item["id"] for item in listing})
        self.assertEqual((await self.client.get(path, headers=student)).status_code, 409)
        self.assertEqual((await self.client.post(path + "/submit", headers=student, json={"answers": answers})).status_code, 409)
        bank = (await self.client.get("/api/v1/admin/questions", headers=admin)).json()
        self.assertEqual(len(bank), 9)
        self.assertEqual([q["catalog_number"] for q in bank], list(range(1, 10)))
        summary = (await self.client.get("/api/v1/admin/summary", headers=admin)).json()
        self.assertEqual(summary["total_questions"], 9)
        self.assertEqual(summary["total_exams"], 0)
        self.assertEqual(summary["total_results"], 1)
        practice = await self.client.post("/api/v1/tests/quick?categoria=Normas%20y%20Se%C3%B1alizaci%C3%B3n%20del%20Tr%C3%A1nsito", headers=student)
        self.assertEqual(practice.status_code, 200, practice.text)
        detail = (await self.client.get(f"/api/v1/tests/{practice.json()['id']}", headers=student)).json()
        self.assertEqual(len(detail["questions"]), 9)
        self.assertNotIn(self.question_ids[0], {q["id"] for q in detail["questions"]})
        mistakes = await self.client.post("/api/v1/tests/mistakes", headers=student)
        self.assertEqual(mistakes.status_code, 200, mistakes.text)
        mistake_detail = (await self.client.get(f"/api/v1/tests/{mistakes.json()['id']}", headers=student)).json()
        self.assertNotIn(self.question_ids[0], {q["id"] for q in mistake_detail["questions"]})
        stats = (await self.client.get("/api/v1/users/me/stats/avanzadas", headers=student)).json()
        self.assertEqual(stats["mistakes_to_review"], 9)
        history = (await self.client.get(f"/api/v1/users/me/tests/{result_id}", headers=student)).json()
        self.assertEqual(history["total_preguntas"], 10)
        self.assertEqual(len(history["detalles"]), 10)

    async def test_admin_question_creation_edit_and_images(self):
        admin = await self.login("admin")
        student = await self.register("editor-test", "editor-test@example.com")
        bank = "/api/v1/admin/questions"
        payload = {
            "texto": "Nueva pregunta de prueba", "texto_en": "New test question", "categoria": "Normas y Señalización del Tránsito",
            "clases": ["Clase B", "Clase C"], "alternativas": {"A": "Primera", "B": "Segunda"},
            "alternativas_en": {"A": "First", "B": "Second"},
            "respuestas_correctas": ["B"], "explicacion": "Nueva explicación", "explicacion_en": "New explanation",
            "image_action": "replace",
            "image_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jxS0AAAAASUVORK5CYII=",
        }
        self.assertEqual((await self.client.post(bank, headers=student, json=payload)).status_code, 403)
        for bad in (
            {"respuestas_correctas": ["Z"]}, {"alternativas": {"A": "Only"}},
            {"clases": []}, {"categoria": "Invented"}, {"texto_en": ""}, {"alternativas_en": {"A": "First"}}, {"explicacion_en": None}, {"image_data": "data:image/png;base64,YWJj"},
        ):
            response = await self.client.post(bank, headers=admin, json={**payload, **bad})
            self.assertEqual(response.status_code, 422, response.text)
        self.assertEqual((await self.client.post(bank, headers=admin, json={**payload, "image_action": "keep", "image_data": None})).status_code, 422)
        created = await self.client.post(bank, headers=admin, json=payload)
        self.assertEqual(created.status_code, 201, created.text)
        record = created.json()
        self.assertEqual(record["nro"], 1736)
        question_id = record["id"]
        found = (await self.client.get(bank + "?search=ref:1736", headers=admin)).json()[0]
        image_id = found["image_ref"].split(":")[1]
        image = await self.client.get(f"/api/v1/tests/images/{image_id}")
        self.assertEqual(image.status_code, 200)
        self.assertEqual(image.headers["content-type"], "image/png")
        self.assertTrue(image.content.startswith(b"\x89PNG"))
        update = {**payload, "texto": "Pregunta corregida", "texto_en": "Corrected question", "image_action": "remove", "image_data": None}
        self.assertEqual((await self.client.put(f"{bank}/{question_id}", headers=student, json=update)).status_code, 403)
        self.assertEqual((await self.client.put(f"{bank}/{question_id}", headers=admin, json=update)).status_code, 422)
        update["image_action"] = "keep"
        self.assertEqual((await self.client.put(f"{bank}/{question_id}", headers=admin, json=update)).status_code, 200)
        found = (await self.client.get(bank + "?search=ref:1736", headers=admin)).json()[0]
        self.assertEqual(found["texto"], "Pregunta corregida")
        self.assertEqual(found["texto_en"], "Corrected question")
        english_search = (await self.client.get(bank + "?search=Corrected%20question", headers=admin)).json()
        self.assertEqual([q["id"] for q in english_search], [question_id])
        self.assertEqual(found["image_ref"], f"upload:{image_id}")
        # The old image is immutable and remains available to saved results.
        self.assertEqual((await self.client.get(f"/api/v1/tests/images/{image_id}")).content, image.content)
        self.assertEqual((await self.client.put(f"{bank}/99999", headers=admin, json=update)).status_code, 404)
        async with self.sessions() as db:
            q = await db.get(Question, question_id)
            self.assertEqual(q.respuestas_correctas, ["B"])
            self.assertEqual(q.nro_pregunta, 1736)

    async def test_edit_keeps_history_and_rejects_stale_attempt(self):
        admin = await self.login("admin")
        student = await self.register("snapshot", "snapshot@example.com")
        exam_path = f"/api/v1/tests/{self.free_id}"
        old = (await self.client.get(exam_path, headers=student)).json()["questions"]
        answers = [{"question_id": q["id"], "respuestas": ["A"]} for q in old]
        revisions = {str(q["id"]): q["revision"] for q in old}
        submitted = await self.client.post(exam_path + "/submit", headers=student,
                                           json={"answers": answers, "revisions": revisions})
        self.assertEqual(submitted.status_code, 200, submitted.text)
        result_id = submitted.json()["test_result_id"]
        q = old[0]
        path = f"/api/v1/admin/questions/{q['id']}"
        change = {"texto": "Pregunta actualizada", "texto_en": "Updated question", "categoria": q["categoria"], "clases": ["Clase B", "Clase C"],
                  "alternativas": q["alternativas"], "alternativas_en": q["alternativas"], "respuestas_correctas": ["B"], "explicacion": "Corregida", "explicacion_en": "Corrected"}
        incompatible = await self.client.put(path, headers=admin, json={**change, "clases": ["Clase C"]})
        self.assertEqual(incompatible.status_code, 409)
        updated = await self.client.put(path, headers=admin, json=change)
        self.assertEqual(updated.status_code, 200, updated.text)
        conflict = await self.client.post(exam_path + "/submit", headers=student,
                                          json={"answers": answers, "revisions": revisions})
        self.assertEqual(conflict.status_code, 409)
        history = (await self.client.get(f"/api/v1/users/me/tests/{result_id}", headers=student)).json()
        self.assertEqual(history["puntaje"], 100)
        self.assertEqual(history["detalles"][0]["correct_answers"], ["A"])
        self.assertEqual(history["detalles"][0]["texto_pregunta"], q["texto"])
        self.assertEqual(history["detalles"][0]["texto_pregunta_en"], q["texto_en"])
        now = (await self.client.get(exam_path + "?mode=study", headers=student)).json()["questions"]
        self.assertEqual(now[0]["correct_answers"], ["B"])
        self.assertEqual(now[0]["texto_en"], "Updated question")
        self.assertEqual(now[0]["explicacion_en"], "Corrected")
        self.assertNotEqual(now[0]["revision"], q["revision"])

    async def test_progress_filters_and_personalized_mistakes(self):
        student = await self.register("progress", "progress@example.com")
        other = await self.register("other-progress", "other-progress@example.com")
        stats_url = "/api/v1/users/me/stats/avanzadas"
        empty = (await self.client.get(stats_url, headers=other)).json()
        self.assertEqual(empty["summary"]["total_tests"], 0)
        self.assertIsNone(empty["summary"]["mejor_puntaje"])
        self.assertEqual(empty["mistakes_to_review"], 0)
        exam_path = f"/api/v1/tests/{self.free_id}"
        answers = [{"question_id": q, "respuestas": ["B"] if i < 2 else ["A"]} for i, q in enumerate(self.question_ids)]
        first = await self.client.post(exam_path + "/submit", headers=student, json={"answers": answers})
        self.assertEqual(first.status_code, 200, first.text)
        stats = (await self.client.get(stats_url + "?days=7&license_class=Clase%20B", headers=student)).json()
        self.assertEqual(stats["summary"]["promedio_puntaje"], 80)
        self.assertEqual(stats["summary"]["correctas"], 8)
        self.assertEqual(stats["summary"]["reprobados"], 1)
        self.assertEqual(stats["mistakes_to_review"], 2)
        self.assertEqual(len(stats["errores_frecuentes"]), 2)
        self.assertEqual(len(stats["actividad"]), 7)
        self.assertEqual(len(stats["evolucion"]), 1)
        self.assertEqual((await self.client.get(stats_url + "?license_class=Clase%20C", headers=student)).json()["summary"]["total_tests"], 0)
        self.assertEqual((await self.client.get(stats_url + "?days=8", headers=student)).status_code, 422)
        mistakes_url = "/api/v1/tests/mistakes?clase_licencia=Clase%20B"
        self.assertEqual((await self.client.post(mistakes_url, headers=other)).status_code, 400)
        practice = await self.client.post(mistakes_url, headers=student)
        self.assertEqual(practice.status_code, 200, practice.text)
        practice_path = f"/api/v1/tests/{practice.json()['id']}"
        self.assertEqual((await self.client.get(practice_path, headers=other)).status_code, 404)
        questions = (await self.client.get(practice_path, headers=student)).json()["questions"]
        self.assertEqual({q["id"] for q in questions}, set(self.question_ids[:2]))
        corrected = await self.client.post(practice_path + "/submit", headers=student,
                                            json={"mode": "study", "answers": [{"question_id": q["id"], "respuestas": ["A"]} for q in questions]})
        self.assertEqual(corrected.status_code, 200, corrected.text)
        updated = (await self.client.get(stats_url, headers=student)).json()
        self.assertEqual(updated["mistakes_to_review"], 0)
        self.assertEqual(updated["summary"]["total_tests"], 2)
        self.assertEqual(updated["summary"]["racha_aprobados"], 1)
        self.assertEqual(updated["summary"]["precision"], 83)
        self.assertEqual((await self.client.get(stats_url, headers=other)).json()["summary"]["total_tests"], 0)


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

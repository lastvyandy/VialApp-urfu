import unittest
from collections import Counter
import re
from types import SimpleNamespace

from sqlalchemy import text, select
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from app.core.question_translations import catalog_translations, matches_source, snapshot_translation
from app.main import initialize_schema
from app.models.models import Question
from app.seed import load_questions


class TranslationTests(unittest.IsolatedAsyncioTestCase):
    async def test_upgrade_and_restore_translations_without_overwriting_edits(self):
        engine = create_async_engine("sqlite+aiosqlite:///:memory:")
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        try:
            # Existing installations do not have the three translation columns.
            async with engine.begin() as conn:
                await conn.execute(text("""
                    CREATE TABLE questions (
                        id INTEGER PRIMARY KEY, nro_pregunta INTEGER NOT NULL UNIQUE,
                        texto TEXT NOT NULL, alternativas JSON NOT NULL, respuestas_correctas JSON NOT NULL,
                        explicacion TEXT, clase_licencia VARCHAR(50) NOT NULL,
                        categoria VARCHAR(120) NOT NULL, imagen_url VARCHAR(255)
                    )
                """))
            await initialize_schema(engine)
            await initialize_schema(engine)
            async with sessions() as db:
                await load_questions(db)
                await db.commit()
                questions = (await db.scalars(select(Question).order_by(Question.nro_pregunta))).all()
                self.assertEqual(len(questions), 864)
                translations = catalog_translations()
                self.assertEqual(set(translations), {q.nro_pregunta for q in questions})
                for q in questions:
                    self.assertTrue(matches_source(translations[q.nro_pregunta], q.texto, q.alternativas, q.explicacion))
                    self.assertTrue(q.texto_en.strip())
                    self.assertEqual(set(q.alternativas_en), set(q.alternativas))
                    self.assertTrue(all(v.strip() for v in q.alternativas_en.values()))
                    self.assertTrue(q.explicacion_en.strip())
                    self.assertEqual(len(set(v.strip().casefold().rstrip(".") for v in q.alternativas_en.values())), len(q.alternativas_en))
                    pairs = [(q.texto, q.texto_en), (q.explicacion, q.explicacion_en)]
                    pairs += [(source, q.alternativas_en[key]) for key, source in q.alternativas.items()]
                    for source, translated in pairs:
                        self.assertEqual(Counter(re.findall(r"\d+", source)), Counter(re.findall(r"\d+", translated)), q.nro_pregunta)
                        self.assertNotRegex(translated, r"[⁇�]|<unk>")
                edited, changed_source, missing = questions[:3]
                edited.texto_en = "Manually reviewed English wording"
                changed_source.texto = "Pregunta personalizada"
                changed_source.texto_en = None
                changed_source.alternativas_en = None
                changed_source.explicacion_en = None
                missing.texto_en = None
                missing.alternativas_en = None
                missing.explicacion_en = None
                refs = (edited.nro_pregunta, changed_source.nro_pregunta, missing.nro_pregunta)
                await db.commit()
            async with sessions() as db:
                await load_questions(db)
                await db.commit()
                by_ref = {q.nro_pregunta: q for q in (await db.scalars(select(Question))).all()}
                self.assertEqual(by_ref[refs[0]].texto_en, "Manually reviewed English wording")
                self.assertEqual(by_ref[refs[1]].texto, "Pregunta personalizada")
                self.assertIsNone(by_ref[refs[1]].texto_en)
                self.assertTrue(by_ref[refs[2]].texto_en)
        finally:
            await engine.dispose()

    async def test_legacy_history_uses_original_snapshot_not_modified_question(self):
        engine = create_async_engine("sqlite+aiosqlite:///:memory:")
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        try:
            await initialize_schema(engine)
            async with sessions() as db:
                await load_questions(db)
                q = await db.scalar(select(Question).order_by(Question.nro_pregunta))
                item = {"nro_pregunta": q.nro_pregunta, "texto_pregunta": q.texto,
                        "alternativas": q.alternativas, "explicacion": q.explicacion}
                expected = q.texto_en
                modified = SimpleNamespace(texto="Edited", alternativas=q.alternativas,
                                           explicacion=q.explicacion, texto_en="New English text",
                                           alternativas_en=q.alternativas_en, explicacion_en=q.explicacion_en)
                snapshot_translation(item, modified)
                self.assertEqual(item["texto_pregunta_en"], expected)
                unmatched = {**item, "texto_pregunta": "Different", "texto_pregunta_en": None,
                             "alternativas_en": None}
                snapshot_translation(unmatched, modified)
                self.assertIsNone(unmatched["texto_pregunta_en"])
        finally:
            await engine.dispose()

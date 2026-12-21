"""Versioned, offline translations of the original question catalog."""
from functools import lru_cache
import hashlib
import json
from pathlib import Path


def source_hash(text, alternatives, explanation):
    source = json.dumps([text, alternatives, explanation or None], ensure_ascii=False,
                        sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(source.encode("utf-8")).hexdigest()


@lru_cache(maxsize=1)
def catalog_translations():
    directory = Path(__file__).resolve().parents[2] / "data" / "translations"
    translations = {}
    for path in sorted(directory.glob("en-*.json")):
        for row in json.loads(path.read_text(encoding="utf-8")):
            number = row["nro_pregunta"]
            if number in translations:
                raise ValueError(f"Duplicate translation reference: {number}")
            translations[number] = row
    if not translations:
        raise ValueError("English question catalog is missing")
    return translations


def matches_source(row, text, alternatives, explanation):
    return row is not None and row["source_hash"] == source_hash(text, alternatives, explanation)


def translated_fields(question):
    return {
        "texto_en": question.texto_en,
        "alternativas_en": question.alternativas_en,
        "explicacion_en": question.explicacion_en,
    }


def snapshot_translation(item, current_question=None):
    """Translate a legacy snapshot only when its original wording matches exactly."""
    if item.get("texto_pregunta_en") and item.get("alternativas_en"):
        return
    source = (item.get("texto_pregunta"), item.get("alternativas"), item.get("explicacion"))
    original_number = item.get("nro_pregunta")
    row = catalog_translations().get(original_number) if original_number else None
    if matches_source(row, *source):
        translation = row
    elif current_question and source_hash(*source) == source_hash(
        current_question.texto, current_question.alternativas, current_question.explicacion
    ):
        translation = translated_fields(current_question)
    else:
        return
    if translation.get("texto_en") and translation.get("alternativas_en"):
        item.update(texto_pregunta_en=translation["texto_en"],
                    alternativas_en=translation["alternativas_en"],
                    explicacion_en=translation.get("explicacion_en"))

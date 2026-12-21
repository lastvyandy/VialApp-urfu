"""Versioned, offline translations of the original question catalog."""
from functools import lru_cache
import hashlib
import json
from pathlib import Path


def source_hash(text, alternatives, explanation):
    source = json.dumps([text, alternatives, explanation or None], ensure_ascii=False,
                        sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(source.encode("utf-8")).hexdigest()


def _load_translations(pattern):
    directory = Path(__file__).resolve().parents[2] / "data" / "translations"
    translations = {}
    for path in sorted(directory.glob(pattern)):
        for row in json.loads(path.read_text(encoding="utf-8")):
            number = row["nro_pregunta"]
            if number in translations:
                raise ValueError(f"Duplicate translation reference: {number}")
            translations[number] = row
    if not translations:
        raise ValueError("English question catalog is missing")
    return translations


@lru_cache(maxsize=1)
def catalog_translations():
    return _load_translations("en-*.json")


@lru_cache(maxsize=1)
def legacy_catalog_translations():
    return _load_translations("legacy-en-*.json")


def find_translation(number, text, alternatives, explanation):
    for catalog in (catalog_translations(), legacy_catalog_translations()):
        row = catalog.get(number)
        if matches_source(row, text, alternatives, explanation):
            return row
    return None


def matches_source(row, text, alternatives, explanation):
    return row is not None and row["source_hash"] == source_hash(text, alternatives, explanation)


def translated_fields(question):
    return {
        "texto_en": question.texto_en,
        "alternativas_en": question.alternativas_en,
        "explicacion_en": question.explicacion_en,
    }


def _present(value):
    return isinstance(value, str) and bool(value.strip())


def missing_translation_fields(text, alternatives, explanation, existing, translation):
    """Fill only missing fields; keep admin-reviewed translations intact."""
    updates = {}
    if not _present(existing.get("texto_en")) and _present(translation.get("texto_en")):
        updates["texto_en"] = translation["texto_en"]
    existing_options = existing.get("alternativas_en") or {}
    translated_options = translation.get("alternativas_en") or {}
    options = {key: value for key, value in existing_options.items() if key in (alternatives or {})}
    for key in alternatives or {}:
        if not _present(options.get(key)) and _present(translated_options.get(key)):
            options[key] = translated_options[key]
    if options != existing_options:
        updates["alternativas_en"] = options
    if _present(explanation) and not _present(existing.get("explicacion_en")):
        if _present(translation.get("explicacion_en")):
            updates["explicacion_en"] = translation["explicacion_en"]
    return updates


def snapshot_translation(item, current_question=None):
    """Translate older snapshots only when their original wording matches exactly."""
    source = (item.get("texto_pregunta"), item.get("alternativas"), item.get("explicacion"))
    original_number = item.get("nro_pregunta")
    translation = find_translation(original_number, *source)
    if translation is None and current_question and source_hash(*source) == source_hash(
        current_question.texto, current_question.alternativas, current_question.explicacion
    ):
        translation = translated_fields(current_question)
    if translation is None:
        return
    keys = {"texto_en": "texto_pregunta_en", "alternativas_en": "alternativas_en",
            "explicacion_en": "explicacion_en"}
    existing = {key: item.get(value) for key, value in keys.items()}
    updates = missing_translation_fields(*source, existing, translation)
    item.update({keys[key]: value for key, value in updates.items()})

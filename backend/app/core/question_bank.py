import base64
import hashlib
import hmac
import json
import binascii
import re
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from typing import Literal

from app.models.models import QuestionImage
from app.core.config import settings

CATEGORIES = (
    "Normas y Señalización del Tránsito",
    "Funcionamiento y Mantenimiento del Vehículo",
    "La Persona en el Tránsito y Convivencia Vial",
    "Siniestros de Tránsito, Factores de Riesgo y Primeros Auxilios",
    "Conducción Eficiente y Medio Ambiente",
    "Otros Temas del Tránsito",
    "Seguridad Vial y Elementos de Protección Personal",
    "Técnicas de Conducción y Control del Vehículo",
    "Usuarios Vulnerables en la Vía",
)
MAX_IMAGE_BYTES = 2 * 1024 * 1024


def decode_image(value):
    match = re.fullmatch(r"data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)", value)
    if not match:
        raise ValueError("Use a PNG, JPEG or WebP image")
    kind, encoded = match.groups()
    try:
        data = base64.b64decode(encoded, validate=True)
    except binascii.Error as exc:
        raise ValueError("Invalid image encoding") from exc
    valid = {
        "png": data.startswith(b"\x89PNG\r\n\x1a\n"),
        "jpeg": data.startswith(b"\xff\xd8\xff"),
        "webp": data.startswith(b"RIFF") and data[8:12] == b"WEBP",
    }
    if not valid[kind] or not 0 < len(data) <= MAX_IMAGE_BYTES:
        raise ValueError("Invalid image or image exceeds 2 MB")
    return f"image/{kind}", data


class QuestionWrite(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    texto: str = Field(min_length=1, max_length=4000)
    alternativas: dict[str, str]
    respuestas_correctas: list[str]
    explicacion: str | None = Field(default=None, max_length=8000)
    texto_en: str = Field(min_length=1, max_length=4000)
    alternativas_en: dict[str, str]
    explicacion_en: str | None = Field(default=None, max_length=8000)
    clases: list[Literal["Clase B", "Clase C"]] = Field(min_length=1, max_length=2)
    categoria: str
    image_action: Literal["keep", "remove", "replace"] = "keep"
    image_data: str | None = Field(default=None, max_length=2_796_300)

    @field_validator("categoria")
    @classmethod
    def known_category(cls, value):
        if value not in CATEGORIES:
            raise ValueError("Unknown question category")
        return value

    @model_validator(mode="after")
    def validate_answers(self):
        keys = list(self.alternativas)
        if not 2 <= len(keys) <= 6 or set(keys) != set("ABCDEF"[:len(keys)]):
            raise ValueError("Provide 2 to 6 alternatives, starting with A")
        if any(not text.strip() or len(text) > 2000 for text in self.alternativas.values()):
            raise ValueError("Every alternative must have text (max 2000 characters)")
        if len({text.strip().casefold() for text in self.alternativas.values()}) != len(keys):
            raise ValueError("Alternatives must be different")
        answers = set(self.respuestas_correctas)
        if not answers or not answers <= set(keys):
            raise ValueError("Select at least one valid correct answer")
        if set(self.alternativas_en) != set(keys):
            raise ValueError("Provide all corresponding English answer options")
        if any(not text.strip() or len(text) > 2000 for text in self.alternativas_en.values()):
            raise ValueError("Every English alternative must have text (max 2000 characters)")
        if len({text.strip().casefold() for text in self.alternativas_en.values()}) != len(keys):
            raise ValueError("English alternatives must be different")
        if bool(self.explicacion) != bool(self.explicacion_en):
            raise ValueError("Provide the explanation in both languages, or leave both blank")
        if self.image_action == "replace":
            if not self.image_data:
                raise ValueError("Choose an image")
            decode_image(self.image_data)
        elif self.image_data is not None:
            raise ValueError("Image data requires replace action")
        return self

    def fields(self):
        return {
            "texto": self.texto,
            "alternativas": dict(sorted((k, v.strip()) for k, v in self.alternativas.items())),
            "respuestas_correctas": sorted(set(self.respuestas_correctas)),
            "explicacion": self.explicacion or None,
            "clase_licencia": ", ".join(sorted(set(self.clases))),
            "categoria": self.categoria,
            "texto_en": self.texto_en,
            "alternativas_en": dict(sorted(self.alternativas_en.items())),
            "explicacion_en": self.explicacion_en or None,
        }


def image_ref(question):
    value = question.imagen_url or ""
    if value == "none" or re.fullmatch(r"upload:[0-9a-f]{32}", value):
        return value
    return None  # Original images are resolved by the frontend catalog.


def apply_image(db, question, payload):
    if payload.image_action == "remove":
        question.imagen_url = "none"
    elif payload.image_action == "replace":
        mime, data = decode_image(payload.image_data)
        image = QuestionImage(id=uuid4().hex, mime=mime, data=data)
        db.add(image)
        question.imagen_url = f"upload:{image.id}"


def question_revision(question):
    # Opaque signature: unlike a plain hash, it cannot reveal the answer by guessing.
    content = json.dumps([question.texto, question.alternativas, question.respuestas_correctas,
                          question.explicacion, question.texto_en, question.alternativas_en, question.explicacion_en,
                          question.categoria, question.clase_licencia,
                          image_ref(question)], ensure_ascii=False, sort_keys=True)
    return hmac.new(settings.SECRET_KEY.encode(), content.encode(), hashlib.sha256).hexdigest()

from typing import Optional, List, Dict, Any, Literal
from datetime import datetime
from app.core.time import as_utc
from pydantic import BaseModel, EmailStr, ConfigDict, Field, field_validator

class UserCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    username: str = Field(min_length=3, max_length=100)
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)
    license_class: Literal["Clase B", "Clase C"] = "Clase B"

    @field_validator("username", "email", mode="before")
    @classmethod
    def trim_identifier(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("username")
    @classmethod
    def valid_username(cls, value):
        if "@" in value or value.lower() == "admin":
            raise ValueError("Choose a different username")
        return value

    @field_validator("password")
    @classmethod
    def valid_password(cls, value):
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must not exceed 72 bytes")
        return value

class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    username: str
    email: str
    license_class: str
    is_admin: bool
    is_premium: bool
    premium_until: Optional[datetime] = None
    created_at: Optional[datetime] = None
    demo_checkout_enabled: bool = False
    profile_completed: bool = True
    password_change_required: bool = False

    @field_validator('premium_until', 'created_at')
    @classmethod
    def normalize_date(cls, value):
        return as_utc(value)

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

class TestCheckoutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    plan_type: Literal["daily", "biweekly", "monthly"]
    outcome: Literal["approved", "declined"]


class AnswerItem(BaseModel):
    question_id: int
    respuestas: List[str]

class SubmitTestRequest(BaseModel):
    answers: List[AnswerItem]
    mode: Literal["exam", "study"] = "exam"
    revisions: Optional[Dict[int, str]] = None

class QuestionOut(BaseModel):
    id: int
    nro_pregunta: int
    texto: str
    texto_en: Optional[str] = None
    alternativas: Dict[str, str]
    alternativas_en: Optional[Dict[str, str]] = None
    categoria: str
    clase_licencia: str
    is_multiple: bool
    correct_answers: Optional[List[str]] = None
    explicacion: Optional[str] = None
    explicacion_en: Optional[str] = None

class ExamListItem(BaseModel):
    id: int
    nombre: str
    clase_licencia: str
    categoria: str
    total_preguntas: int
    is_free: bool
    can_access: bool
    last_passed: Optional[bool] = None
    completado: bool = False
    ultimo_puntaje: Optional[int] = None
    last_result_id: Optional[int] = None

class TestResultSummary(BaseModel):
    id: int
    test_id: int
    nombre_test: str
    clase_licencia: str
    categoria: str
    correctas: int
    total_preguntas: int
    puntaje: int
    fecha: datetime
    detalles: Optional[List[Dict[str, Any]]] = None

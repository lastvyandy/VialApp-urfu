from secrets import token_urlsafe
from pathlib import Path
import os
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

def local_secret():
    path = Path(__file__).resolve().parents[2] / ".session-key"
    try:
        return path.read_text(encoding="utf-8").strip()
    except FileNotFoundError:
        key = token_urlsafe(48)
        try:
            fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as file:
                file.write(key)
            return key
        except FileExistsError:
            return path.read_text(encoding="utf-8").strip()


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_ignore_empty=True)
    PROJECT_NAME: str = "VialApp API"
    ENVIRONMENT: str = "development"
    LOCAL_ADMIN_ENABLED: bool = False
    LOCAL_ADMIN_PASSWORD: str = ""
    DATABASE_URL: str = "sqlite+aiosqlite:///./vialapp.db"
    SECRET_KEY: str = Field(default_factory=local_secret)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080"

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

settings = Settings()

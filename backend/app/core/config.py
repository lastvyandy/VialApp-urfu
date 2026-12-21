from secrets import token_urlsafe
from pathlib import Path
import os
from pydantic import model_validator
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
    SECRET_KEY: str = ""
    DEMO_CHECKOUT_ENABLED: bool = False
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080"

    @model_validator(mode="after")
    def validate_environment(self):
        if self.ENVIRONMENT == "development":
            if not self.SECRET_KEY:
                self.SECRET_KEY = local_secret()
        elif self.ENVIRONMENT == "production":
            if len(self.SECRET_KEY) < 32 or self.SECRET_KEY in {"change-me", "replace-me"}:
                raise ValueError("Production requires a private SECRET_KEY of at least 32 characters")
            if self.LOCAL_ADMIN_ENABLED:
                raise ValueError("Automatic local admin is not allowed in production")
        else:
            raise ValueError("ENVIRONMENT must be development or production")
        return self

    @property
    def demo_checkout_available(self):
        return self.ENVIRONMENT == "development" or self.DEMO_CHECKOUT_ENABLED

    @property
    def cors_origins_list(self) -> list[str]:
        if self.ENVIRONMENT == "production" and self.CORS_ORIGINS == type(self).model_fields["CORS_ORIGINS"].default:
            return []
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

settings = Settings()

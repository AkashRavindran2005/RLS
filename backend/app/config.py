"""Application configuration loaded from environment variables."""

from typing import Any

from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # ── Application ──────────────────────────────────────────────────────
    APP_NAME: str = "SecureTenant VMS"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False

    # ── Database ─────────────────────────────────────────────────────────
    # Runtime connection (securetenant_app — subject to RLS)
    DATABASE_URL: str = "postgresql+asyncpg://securetenant_app:apppass@localhost:5432/securetenant"
    # Admin connection (securetenant_admin — bypasses RLS, used for migrations & seeding)
    ADMIN_DATABASE_URL: str = "postgresql+asyncpg://securetenant_admin:adminpass@localhost:5432/securetenant"

    # Pool settings
    DB_POOL_SIZE: int = 20
    DB_MAX_OVERFLOW: int = 10
    DB_POOL_TIMEOUT: int = 30
    DB_POOL_RECYCLE: int = 1800

    # ── JWT ───────────────────────────────────────────────────────────────
    JWT_SECRET_KEY: str = Field(
        default="change-me-super-secret-key-at-least-32-chars-long!!",
        validation_alias=AliasChoices("JWT_SECRET_KEY", "SECRET_KEY"),
    )
    JWT_REFRESH_SECRET_KEY: str = Field(
        default="change-me-refresh-secret-key-at-least-32-chars!!",
        validation_alias=AliasChoices("JWT_REFRESH_SECRET_KEY", "REFRESH_SECRET_KEY"),
    )
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ── CORS ──────────────────────────────────────────────────────────────
    # Stored as str because pydantic_settings can't parse comma-separated values as list
    BACKEND_CORS_ORIGINS: str = "http://localhost:3000,http://localhost:5173"

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse BACKEND_CORS_ORIGINS as a list of origins."""
        return [origin.strip() for origin in self.BACKEND_CORS_ORIGINS.split(",") if origin.strip()]

    # ── Rate Limiting ─────────────────────────────────────────────────────
    RATE_LIMIT_DEFAULT: str = "100/minute"
    RATE_LIMIT_AUTH: str = "10/minute"

    # ── Super Admin bootstrap ─────────────────────────────────────────────
    FIRST_SUPERADMIN_EMAIL: str = Field(
        default="admin@securetenant.io",
        validation_alias=AliasChoices("FIRST_SUPERADMIN_EMAIL", "SUPERADMIN_EMAIL"),
    )
    FIRST_SUPERADMIN_PASSWORD: str = Field(
        default="SuperAdmin123!",
        validation_alias=AliasChoices("FIRST_SUPERADMIN_PASSWORD", "SUPERADMIN_PASSWORD"),
    )

    # ── App DB User (for RLS grants) ──────────────────────────────────────
    APP_DB_USER: str = "securetenant_app"
    APP_DB_PASSWORD: str = "AppUserSecurePass456!"


settings = Settings()

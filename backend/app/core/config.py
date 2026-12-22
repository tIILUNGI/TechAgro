from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "TECAGRO API"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "postgresql+psycopg://tecagro:tecagro_dev_password@localhost:5433/tecagro"
    cors_origins: str = "http://localhost:3000"

    # Auth (dev default; override via environment in real deployments)
    jwt_secret: str = "change-me-in-production-tecagro-dev-secret"
    jwt_algorithm: str = "HS256"
    jwt_access_token_minutes: int = 60 * 8

    # Optional SMTP (if not configured, forgot-password returns dev token in non-production)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "no-reply@tecagro.local"
    smtp_use_tls: bool = True

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()

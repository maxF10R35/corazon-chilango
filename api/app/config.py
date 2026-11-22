"""Configuración de la API: variables de entorno o archivo api/.env."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

# Nombre de la app del lado de la API. En la app móvil vive en app/src/copy/es-MX.ts (APP_NAME).
APP_NAME = "Corazón Chilango"

ORIGENES_LOCALES = ("http://localhost:8081", "http://127.0.0.1:8081")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    database_url: str = "sqlite:///./demo.db"
    seed_dir: str = "../data/seed"
    lenguaje_prohibido: str = "../tools/lenguaje_prohibido.json"
    modo: str = "demo"
    # Origen extra para CORS, p. ej. la app web abierta desde otra máquina de la red: http://192.168.1.50:8081
    cors_origen_lan: str = ""

    @property
    def cors_origenes(self) -> list[str]:
        origenes = list(ORIGENES_LOCALES)
        if self.cors_origen_lan:
            origenes.append(self.cors_origen_lan.rstrip("/"))
        return origenes


@lru_cache
def get_settings() -> Settings:
    return Settings()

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
    # Servicio de voz (P15, docs/08 §8): en compose se llama por su nombre de servicio.
    voz_url: str = "http://voz:8100"
    voz_timeout_s: float = 30.0
    voz_max_bytes: int = 10_000_000  # el mismo límite que el servicio de voz
    # IA en la plática (P16, docs/08 §2): apagada por omisión; la defensa usa el guion. La clave solo en api/.env.
    cochi_ia: bool = False
    anthropic_api_key: str = ""
    ia_modelo_cochi: str = "claude-sonnet-5-5"
    ia_modelo_clasificador: str = "claude-haiku-5-5"
    ia_espera_cochi_s: float = 8.0  # ⚙ si Claude tarda más, contesta el guion
    ia_espera_clasificador_s: float = 5.0  # ⚙ si tarda más, clasifica el de palabras clave
    ia_tope_usd: float = 3.50  # ⚙ tope de gasto (decisión del 26/11); al llegar, la IA se apaga sola
    ia_historial_turnos: int = 6  # ⚙ turnos de la plática en curso que recibe Cochi (solo en memoria)
    prompts_dir: str = "../prompts"
    # Administración (P18): solo el hash de la contraseña (scripts/clave_admin.py lo escribe aquí); nunca en claro.
    admin_clave_hash: str = ""
    admin_sesion_horas: float = 8.0
    # Modo real (P21, docs/01 §9): revisión de plazos con la hora real y respaldo diario de la base.
    revision_cada_s: float = 60.0  # ⚙
    respaldos_dir: str = "./respaldos"
    respaldos_conservar: int = 7  # ⚙
    # Avisos push y correo (P23, docs/CONFIGURAR_AVISOS_Y_CORREO.md). Vacíos = apagados: todo sigue como en P22.
    # La clave de servicio de Firebase vive en api/secretos/ (fuera de git); aquí solo su ruta.
    firebase_credenciales: str = ""
    smtp_servidor: str = ""
    smtp_puerto: int = 587
    smtp_usuario: str = ""
    smtp_clave: str = ""
    smtp_remitente: str = ""

    @property
    def cors_origenes(self) -> list[str]:
        origenes = list(ORIGENES_LOCALES)
        if self.cors_origen_lan:
            origenes.append(self.cors_origen_lan.rstrip("/"))
        return origenes


@lru_cache
def get_settings() -> Settings:
    return Settings()

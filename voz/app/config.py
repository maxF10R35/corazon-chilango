"""Configuración del servicio de voz por variables de entorno (compose.yaml)."""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Config:
    modelo_dir: str = "/modelos/faster-whisper-large-v3-turbo"
    dispositivo: str = "auto"  # auto: GPU si funciona; si no, procesador
    max_segundos: float = 60.0  # ⚙ docs/04 §3: máximo de una grabación
    max_bytes: int = 10_000_000  # 60 s de audio sin comprimir a 48 kHz caben de sobra


def leer_config() -> Config:
    base = Config()
    return Config(
        modelo_dir=os.environ.get("MODELO_DIR", base.modelo_dir),
        dispositivo=os.environ.get("VOZ_DISPOSITIVO", base.dispositivo),
        max_segundos=float(os.environ.get("VOZ_MAX_SEGUNDOS", base.max_segundos)),
        max_bytes=int(os.environ.get("VOZ_MAX_BYTES", base.max_bytes)),
    )

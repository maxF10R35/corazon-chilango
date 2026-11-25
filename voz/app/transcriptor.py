"""Voz a texto con Whisper large-v3-turbo (faster-whisper, licencia MIT).

Interfaz `Transcriptor` para poder probar sin el modelo y cambiar de motor después. El texto se devuelve y no se
guarda ni se registra.
"""

import logging
import threading
from pathlib import Path
from typing import Protocol

import numpy as np

from .audio import TASA

registro = logging.getLogger("voz")


class Transcriptor(Protocol):
    dispositivo: str
    modelo: str

    def transcribir(self, senal: np.ndarray) -> str: ...


class TranscriptorWhisper:
    """Carga el modelo una vez. Con `auto` prueba la GPU con un segundo de silencio y, si falla (sin GPU o sin
    las librerías de CUDA), usa el procesador."""

    def __init__(self, carpeta: str, dispositivo: str = "auto"):
        from faster_whisper import WhisperModel

        if not Path(carpeta, "model.bin").exists():
            raise FileNotFoundError(f"No está el modelo en {carpeta} (ver voz/README.md).")
        candidatos = ["cuda", "cpu"] if dispositivo == "auto" else [dispositivo]
        ultimo_error: Exception | None = None
        for candidato in candidatos:
            tipo = "int8_float16" if candidato == "cuda" else "int8"
            try:
                modelo = WhisperModel(carpeta, device=candidato, compute_type=tipo)
                self._transcribir_con(modelo, np.zeros(TASA, dtype=np.float32))  # calienta y comprueba
            except Exception as error:  # la GPU puede fallar al cargar o en la primera transcripción
                registro.warning("No se pudo usar %s: %s", candidato, type(error).__name__)
                ultimo_error = error
                continue
            self._modelo, self.dispositivo = modelo, candidato
            break
        else:
            raise RuntimeError("No se pudo cargar el modelo de voz.") from ultimo_error
        self.modelo = Path(carpeta).name
        self._candado = threading.Lock()  # una transcripción a la vez sobre el mismo modelo

    @staticmethod
    def _transcribir_con(modelo, senal: np.ndarray) -> str:
        segmentos, _ = modelo.transcribe(senal, language="es", beam_size=5, vad_filter=True)
        return " ".join(s.text.strip() for s in segmentos).strip()

    def transcribir(self, senal: np.ndarray) -> str:
        with self._candado:
            return self._transcribir_con(self._modelo, senal)

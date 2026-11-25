"""Voz de Cochi (P15 paso E, docs/08 §8): texto → voz con un modelo abierto, en nuestro servidor.

Interfaz `Sintetizador` para probar sin modelo y cambiar de motor cuando el equipo elija la voz
(DECISIONES_PENDIENTES #31). El texto y el audio solo viven en memoria durante la petición.
"""

from typing import Protocol

import numpy as np

from .config import Config


class Sintetizador(Protocol):
    motor: str  # p. ej. "qwen3-tts-0.6b"
    voz: str  # nombre de la voz dentro del motor
    tasa: int  # muestras por segundo de lo que devuelve

    def sintetizar(self, texto: str) -> np.ndarray:
        """Señal mono en float32 entre -1 y 1."""
        ...


MOTORES = ("ninguno",)


def cargar_sintetizador(config: Config) -> Sintetizador | None:
    """El motor configurado en VOZ_COCHI_MOTOR; None si es "ninguno" (la app usa la voz del aparato)."""
    if config.motor_cochi == "ninguno":
        return None
    raise ValueError(f"Motor de voz desconocido: {config.motor_cochi} (opciones: {', '.join(MOTORES)})")

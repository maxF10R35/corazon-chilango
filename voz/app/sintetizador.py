"""Voz de Cochi (P15 paso E, docs/08 §8): texto → voz con un modelo abierto, en nuestro servidor.

El equipo eligió Kokoro-82M el 25/11 (DECISIONES_PENDIENTES #31), con dos voces: «dora» (mujer, por omisión) y
«alex» (hombre). La interfaz `Sintetizador` permite probar sin modelo y cambiar de motor. El texto y el audio solo
viven en memoria durante la petición.
"""

from typing import Protocol

import numpy as np

from .config import Config


class VozDesconocida(ValueError):
    """La voz pedida no existe en este motor."""


class Sintetizador(Protocol):
    motor: str  # p. ej. "kokoro-82m"
    voz: str  # la voz por omisión
    voces: tuple[str, ...]  # las que se pueden pedir
    tasa: int  # muestras por segundo de lo que devuelve

    def sintetizar(self, texto: str, voz: str | None = None) -> np.ndarray:
        """Señal mono en float32 entre -1 y 1. `VozDesconocida` si la voz no está en `voces`."""
        ...


MOTORES = ("ninguno", "kokoro")


def cargar_sintetizador(config: Config) -> Sintetizador | None:
    """El motor configurado en VOZ_COCHI_MOTOR; None si es "ninguno" (la app usa la voz del aparato)."""
    if config.motor_cochi == "ninguno":
        return None
    if config.motor_cochi == "kokoro":
        from .kokoro import SintetizadorKokoro

        return SintetizadorKokoro(config.kokoro_dir, config.voz_cochi)
    raise ValueError(f"Motor de voz desconocido: {config.motor_cochi} (opciones: {', '.join(MOTORES)})")

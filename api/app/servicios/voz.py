"""Cliente del servicio de voz (P15, docs/08 §8).

PRIVACIDAD (CLAUDE.md, regla 1): el audio llega a la API en memoria, se reenvía al servicio de voz y se descarta;
el texto transcrito entra al turno como si la persona lo hubiera escrito y tampoco se guarda. Los errores no
llevan ni el audio ni el texto.
"""

import json
import urllib.error
import urllib.request
from dataclasses import dataclass

from ..config import get_settings


class VozNoDisponible(RuntimeError):
    """El servicio de voz no responde o no tiene el modelo."""


class AudioInvalido(ValueError):
    """Lo que llegó no es un audio que se pueda leer."""


class AudioDemasiadoLargo(ValueError):
    """La grabación pasa del máximo (⚙ 60 s)."""


@dataclass(frozen=True)
class Transcripcion:
    texto: str
    duracion_s: float


def transcribir(audio: bytes, tipo: str | None) -> Transcripcion:
    ajustes = get_settings()
    peticion = urllib.request.Request(
        f"{ajustes.voz_url.rstrip('/')}/transcribir",
        data=audio,
        headers={"Content-Type": tipo or "application/octet-stream"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(peticion, timeout=ajustes.voz_timeout_s) as respuesta:
            datos = json.loads(respuesta.read())
    except urllib.error.HTTPError as error:
        if error.code == 400:
            raise AudioInvalido() from None
        if error.code == 413:
            raise AudioDemasiadoLargo() from None
        raise VozNoDisponible() from None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        raise VozNoDisponible() from None
    return Transcripcion(str(datos.get("texto", "")).strip(), float(datos.get("duracion_s", 0.0)))

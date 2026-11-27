"""Cliente del servicio de voz (P15, docs/08 §8).

PRIVACIDAD (CLAUDE.md, regla 1): el audio llega a la API en memoria, se reenvía al servicio de voz y se descarta;
el texto transcrito entra al turno como si la persona lo hubiera escrito y tampoco se guarda. La voz de Cochi
(`sintetizar`) vuelve en memoria y se entrega a la app por un enlace temporal (`audios_cochi.py`). Los errores no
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


@dataclass(frozen=True)
class AudioDeCochi:
    datos: bytes
    tipo: str
    duracion_s: float


def sintetizar(texto: str, voz: str | None = None) -> AudioDeCochi:
    """La voz de Cochi en MP3, con la voz pedida («dora» o «alex») o la de omisión. Cualquier falla del servicio
    (también una voz que no existe) es `VozNoDisponible`: la app usa la voz del aparato."""
    ajustes = get_settings()
    cuerpo = {"texto": texto} if voz is None else {"texto": texto, "voz": voz}
    peticion = urllib.request.Request(
        f"{ajustes.voz_url.rstrip('/')}/hablar",
        data=json.dumps(cuerpo).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(peticion, timeout=ajustes.voz_timeout_s) as respuesta:
            datos = respuesta.read()
            tipo = respuesta.headers.get("Content-Type", "audio/mpeg")
            duracion = float(respuesta.headers.get("X-Duracion-S", "0") or 0)
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):  # HTTPError incluido
        raise VozNoDisponible() from None
    if not datos:
        raise VozNoDisponible()
    return AudioDeCochi(datos, tipo, duracion)


SIN_VOZ = {"voz_a_texto": False, "voz_de_cochi": False, "voces": []}


def diagnostico(timeout_s: float) -> dict[str, object]:
    """Para la pantalla de administración (P18): lo de `salud` más el dispositivo (cuda o cpu) y los modelos."""
    url = f"{get_settings().voz_url.rstrip('/')}/salud"
    try:
        with urllib.request.urlopen(url, timeout=timeout_s) as respuesta:
            datos = json.loads(respuesta.read())
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return {**SIN_VOZ, "responde": False, "dispositivo": None, "modelo_voz_a_texto": None, "motor_cochi": None}
    cochi = datos.get("voz_de_cochi") or {}
    return {
        "responde": True,
        "voz_a_texto": datos.get("status") == "ok",
        "voz_de_cochi": bool(cochi),
        "voces": [str(v) for v in cochi.get("voces", [])] if isinstance(cochi, dict) else [],
        "dispositivo": datos.get("dispositivo"),
        "modelo_voz_a_texto": datos.get("modelo"),
        "motor_cochi": cochi.get("motor") if isinstance(cochi, dict) else None,
    }


def salud(timeout_s: float) -> dict[str, object]:
    """Qué partes del servicio de voz están listas y qué voces de Cochi hay. Sin respuesta, ninguna."""
    url = f"{get_settings().voz_url.rstrip('/')}/salud"
    try:
        with urllib.request.urlopen(url, timeout=timeout_s) as respuesta:
            datos = json.loads(respuesta.read())
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return dict(SIN_VOZ)
    cochi = datos.get("voz_de_cochi") or {}
    return {
        "voz_a_texto": datos.get("status") == "ok",
        "voz_de_cochi": bool(cochi),
        "voces": [str(v) for v in cochi.get("voces", [])] if isinstance(cochi, dict) else [],
    }

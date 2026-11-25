"""Voz de Cochi generada en nuestro servicio de voz (P15 paso E, docs/08 §8).

POST /voz/cochi convierte en voz un texto que la app va a leer en voz alta (las respuestas de Cochi y los botones
«Escuchar») y devuelve un enlace temporal; GET /voz/audio/{audio_id} entrega el MP3. GET /voz/estado le dice a la app
si puede usar el micrófono y la voz del servidor o si se queda con la del aparato. El texto no se guarda ni se
registra; el audio vence a los ⚙ 2 minutos.
"""

import asyncio
import time
from dataclasses import dataclass

from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from pydantic import BaseModel, Field

from ..servicios import voz as servicio_voz
from ..servicios.audios_cochi import almacen
from .dependencias import ActorActual

router = APIRouter(prefix="/voz", tags=["voz"])

ESPERA_SALUD_S = 2.5  # ⚙ si el servicio de voz no contesta en este tiempo, se toma como apagado
VIGENCIA_ESTADO_S = 30.0  # ⚙ cada cuánto se vuelve a preguntar
_estado: dict[str, object] = {"valor": None, "hasta": 0.0}


class TextoParaVoz(BaseModel):
    texto: str = Field(min_length=1, max_length=1000)
    voz: str | None = Field(default=None, pattern=r"^[a-z]{1,20}$")  # «dora» o «alex» (GET /voz/estado)


@dataclass(frozen=True)
class EstadoVoz:
    voz_a_texto: bool
    voz_de_cochi: bool
    voces: list[str]  # las voces de Cochi que se pueden elegir; la primera es la de omisión


@dataclass(frozen=True)
class AudioListo:
    audio: str  # ruta relativa a la API: GET /voz/audio/{audio_id}
    duracion_s: float


@router.get("/estado")
async def estado() -> EstadoVoz:
    """Sin encabezado: la app lo consulta al abrir, antes de elegir usuario."""
    if _estado["valor"] is None or time.monotonic() >= _estado["hasta"]:
        try:
            valor = await asyncio.wait_for(run_in_threadpool(servicio_voz.salud, ESPERA_SALUD_S), ESPERA_SALUD_S + 0.5)
        except TimeoutError:  # p. ej. el nombre del servicio tarda en no resolverse
            valor = dict(servicio_voz.SIN_VOZ)
        _estado.update(valor=EstadoVoz(**valor), hasta=time.monotonic() + VIGENCIA_ESTADO_S)
    return _estado["valor"]  # type: ignore[return-value]


def olvidar_estado() -> None:
    """Para las pruebas y al reiniciar la demo."""
    _estado.update(valor=None, hasta=0.0)


@router.post("/cochi")
async def voz_de_cochi(cuerpo: TextoParaVoz, _actor: ActorActual) -> AudioListo:
    """Cualquier usuario de la demo: el texto es lo que la app está por leer en voz alta, con la voz que la persona
    eligió en Ajustes. Si falla, 503 con `motivo: voz_no_disponible` y la app usa la voz del aparato."""
    try:
        audio = await run_in_threadpool(servicio_voz.sintetizar, cuerpo.texto, cuerpo.voz)
    except servicio_voz.VozNoDisponible:
        raise HTTPException(
            503, {"motivo": "voz_no_disponible", "mensaje": "La voz de Cochi no está disponible."}
        ) from None
    return AudioListo(f"/voz/audio/{almacen.agregar(audio)}", round(audio.duracion_s, 2))


@router.get("/audio/{audio_id}", responses={200: {"content": {"audio/mpeg": {}}}})
def audio(audio_id: str) -> Response:
    """Sin encabezado: el reproductor del navegador no puede mandarlo. El id es aleatorio y vence pronto."""
    guardado = almacen.obtener(audio_id)
    if guardado is None:
        raise HTTPException(404, "Ese audio ya venció.")
    return Response(guardado.datos, media_type=guardado.tipo, headers={"Cache-Control": "no-store"})

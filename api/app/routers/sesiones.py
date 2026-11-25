"""Conversación de la persona mayor con Cochi. El texto del turno entra en el cuerpo y no sale de aquí:
no se registra en logs ni se devuelve en errores (ver main.py, manejo de errores de validación).
El turno por voz (P15, docs/08 §8) recibe el audio, lo manda a transcribir y descarta audio y texto igual."""

from dataclasses import dataclass
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field
from sqlmodel import Session

from ..config import get_settings
from ..conversation.sesiones import (
    Banner,
    RespuestaCierre,
    RespuestaInicio,
    RespuestaTurno,
    SesionAjena,
    SesionNoEncontrada,
    servicio,
)
from ..db import get_session
from ..domain.permisos import Rol
from ..servicios import voz as servicio_voz
from .dependencias import ActorActual

router = APIRouter(prefix="/sesiones", tags=["conversación"])


def persona_mayor_actual(actor: ActorActual) -> str:
    """Solo la persona mayor platica con Cochi, y solo en su propia sesión."""
    if actor.rol != Rol.PERSONA_MAYOR:
        raise HTTPException(403, "Solo la persona mayor puede platicar con Cochi.")
    return actor.id


MAX_TEXTO = 1000


class Turno(BaseModel):
    texto: str = Field(min_length=1, max_length=MAX_TEXTO)


@dataclass(frozen=True)
class RespuestaTurnoVoz:
    """La respuesta de un turno escrito más lo que se entendió, para que la persona lo vea en su burbuja.
    Solo regresa a la persona mayor que habló; no se guarda."""

    transcripcion: str
    respuesta: str
    modo_crisis: bool
    nivel_crisis: str
    banner: Banner | None = None
    esperando_confirmacion: bool = False


Persona = Annotated[str, Depends(persona_mayor_actual)]
BD = Annotated[Session, Depends(get_session)]


def _con_errores(funcion, *args):
    try:
        return funcion(*args)
    except SesionNoEncontrada:
        raise HTTPException(404, "Esa plática ya terminó o no existe.") from None
    except SesionAjena:
        raise HTTPException(403, "Esa plática es de otra persona.") from None


@router.post("/iniciar")
def iniciar(persona_id: Persona, db: BD) -> RespuestaInicio:
    return servicio.iniciar(db, persona_id)


@router.post("/{sesion_id}/turno")
def turno(sesion_id: str, cuerpo: Turno, persona_id: Persona, db: BD) -> RespuestaTurno:
    return _con_errores(servicio.turno, db, sesion_id, persona_id, cuerpo.texto)


@router.post("/{sesion_id}/terminar")
def terminar(sesion_id: str, persona_id: Persona, db: BD) -> RespuestaCierre:
    return _con_errores(servicio.terminar, db, sesion_id, persona_id)


def _error_voz(codigo: int, motivo: str, mensaje: str) -> HTTPException:
    """`motivo` le dice a la app qué texto mostrar (app/src/copy/es-MX.ts); nunca lleva el audio ni el texto."""
    return HTTPException(codigo, {"motivo": motivo, "mensaje": mensaje})


AUDIO_LARGO = (413, "audio_largo", "La grabación es demasiado larga.")
AUDIO_INVALIDO = (400, "audio_invalido", "No se pudo leer el audio.")


@router.post(
    "/{sesion_id}/turno-voz",
    openapi_extra={
        "requestBody": {
            "required": True,
            "description": "La grabación tal cual (webm u ogg del navegador, m4a de Android, wav).",
            "content": {"audio/*": {"schema": {"type": "string", "format": "binary"}}},
        }
    },
)
async def turno_voz(sesion_id: str, request: Request, persona_id: Persona, db: BD) -> RespuestaTurnoVoz:
    """Un turno hablado: el audio va al servicio de voz y el texto entra al mismo turno que uno escrito
    (léxico de crisis primero, luego el clasificador). Errores con `motivo`: `audio_invalido` (400),
    `audio_largo` (413), `sin_voz` (422, no se entendió nada y no cuenta como turno) y `voz_no_disponible` (503)."""
    # Primero los permisos: el audio de una petición que no procede no se manda a transcribir.
    await run_in_threadpool(_con_errores, servicio.verificar, sesion_id, persona_id)
    maximo = get_settings().voz_max_bytes
    declarado = request.headers.get("content-length", "")
    if declarado.isdigit() and int(declarado) > maximo:
        raise _error_voz(*AUDIO_LARGO)
    audio = await request.body()
    if len(audio) > maximo:
        raise _error_voz(*AUDIO_LARGO)
    if not audio:
        raise _error_voz(*AUDIO_INVALIDO)
    try:
        entendido = await run_in_threadpool(servicio_voz.transcribir, audio, request.headers.get("content-type"))
    except servicio_voz.AudioDemasiadoLargo:
        raise _error_voz(*AUDIO_LARGO) from None
    except servicio_voz.AudioInvalido:
        raise _error_voz(*AUDIO_INVALIDO) from None
    except servicio_voz.VozNoDisponible:
        raise _error_voz(503, "voz_no_disponible", "El servicio de voz no está disponible.") from None
    texto = entendido.texto[:MAX_TEXTO]
    if not texto:
        raise _error_voz(422, "sin_voz", "No se entendió nada en la grabación.")
    r: RespuestaTurno = await run_in_threadpool(_con_errores, servicio.turno, db, sesion_id, persona_id, texto)
    return RespuestaTurnoVoz(texto, r.respuesta, r.modo_crisis, r.nivel_crisis, r.banner, r.esperando_confirmacion)

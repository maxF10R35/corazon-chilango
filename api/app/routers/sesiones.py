"""Conversación de la persona mayor con Cochi. El texto del turno entra en el cuerpo y no sale de aquí:
no se registra en logs ni se devuelve en errores (ver main.py, manejo de errores de validación)."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session

from ..conversation.sesiones import (
    RespuestaCierre,
    RespuestaInicio,
    RespuestaTurno,
    SesionAjena,
    SesionNoEncontrada,
    servicio,
)
from ..db import get_session
from ..domain.permisos import Rol
from .dependencias import ActorActual

router = APIRouter(prefix="/sesiones", tags=["conversación"])


def persona_mayor_actual(actor: ActorActual) -> str:
    """Solo la persona mayor platica con Cochi, y solo en su propia sesión."""
    if actor.rol != Rol.PERSONA_MAYOR:
        raise HTTPException(403, "Solo la persona mayor puede platicar con Cochi.")
    return actor.id


class Turno(BaseModel):
    texto: str = Field(min_length=1, max_length=1000)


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

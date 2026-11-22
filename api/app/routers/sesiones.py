"""Conversación de la persona mayor con Cochi. El texto del turno entra en el cuerpo y no sale de aquí:
no se registra en logs ni se devuelve en errores (ver main.py, manejo de errores de validación)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException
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
from ..seed import usuarios_demo

router = APIRouter(prefix="/sesiones", tags=["conversación"])


def persona_mayor_actual(x_demo_user: Annotated[str | None, Header()] = None) -> str:
    """Autenticación simulada (CLAUDE.md §2): el encabezado X-Demo-User debe ser una persona mayor."""
    if not x_demo_user:
        raise HTTPException(401, "Falta el encabezado X-Demo-User (autenticación simulada).")
    usuario = next((u for u in usuarios_demo() if u["id"] == x_demo_user), None)
    if usuario is None:
        raise HTTPException(401, "Usuario de demo desconocido.")
    if usuario["rol"] != "persona_mayor":
        raise HTTPException(403, "Solo la persona mayor puede platicar con Cochi.")
    return x_demo_user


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

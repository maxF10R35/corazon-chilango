"""Panel de demo. Solo se registra con MODO=demo (ver main.py)."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends
from sqlmodel import Session

from ..db import get_session
from ..domain import clock
from ..seed import cargar_semilla, usuarios_demo

router = APIRouter(prefix="/demo", tags=["demo"])


@router.post("/reset")
def reiniciar_demo(session: Annotated[Session, Depends(get_session)]) -> dict[str, Any]:
    """Reinicia el reloj simulado a reloj_inicio y vuelve a cargar la semilla."""
    clock.reiniciar()
    conteos = cargar_semilla(session)
    return {"reloj": clock.ahora().isoformat(), "conteos": conteos}


@router.get("/usuarios")
def listar_usuarios_demo() -> list[dict[str, Any]]:
    """Usuarios ficticios para la autenticación simulada (encabezado X-Demo-User)."""
    return usuarios_demo()

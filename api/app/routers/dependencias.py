"""Usuario actual (autenticación simulada, CLAUDE.md §2) y verificación de permisos (docs/03)."""

from typing import Annotated

from fastapi import Depends, Header, HTTPException
from sqlmodel import Session

from .. import repositorio as repo
from ..db import get_session
from ..domain import clock
from ..domain.contexto import ContextoPersona
from ..domain.permisos import Accion, Actor, Recurso, Rol, puede
from ..servicios import administracion
from ..servicios.usuarios import usuarios_disponibles

MENSAJES = {
    Accion.ADELANTAR_RELOJ: "No tiene permiso para usar el Panel de demo.",
    Accion.REINICIAR_DEMO: "No tiene permiso para usar el Panel de demo.",
    Accion.VER_BITACORA: "No tiene permiso para usar el Panel de demo.",
    Accion.VER_ENLACES_ACTIVACION: "No tiene permiso para usar el Panel de demo.",
}
POR_DEFECTO = "No tiene permiso para esta acción."


BD = Annotated[Session, Depends(get_session)]


def actor_actual(
    db: BD,
    x_demo_user: Annotated[str | None, Header()] = None,
    x_admin_token: Annotated[str | None, Header()] = None,
) -> Actor:
    # P18: con una sesión de administración válida, el rol es Administración (la matriz decide qué puede).
    if administracion.sesion_valida(x_admin_token):
        return Actor(administracion.ACTOR_ID, Rol.ADMINISTRACION)
    if not x_demo_user:
        if x_admin_token:
            raise HTTPException(401, {"motivo": "sesion_admin", "mensaje": "La sesión de administración terminó."})
        raise HTTPException(401, "Falta el encabezado X-Demo-User (autenticación simulada).")
    usuario = next((u for u in usuarios_disponibles(db) if u["id"] == x_demo_user), None)
    if usuario is None:
        raise HTTPException(401, "Usuario de demo desconocido.")
    return Actor(usuario["id"], Rol(usuario["rol"]))


ActorActual = Annotated[Actor, Depends(actor_actual)]


def exigir(actor: Actor, accion: Accion, recurso: Recurso, mensaje: str | None = None) -> None:
    """403 con un mensaje claro en español si la matriz de permisos no lo permite."""
    if not puede(actor, accion, recurso):
        raise HTTPException(403, mensaje or MENSAJES.get(accion, POR_DEFECTO))


def contexto(db: Session, persona_id: str) -> ContextoPersona:
    try:
        return repo.cargar_contexto(db, persona_id)
    except LookupError:
        raise HTTPException(404, "No existe esa persona.") from None


def recurso(ctx: ContextoPersona, alerta=None) -> Recurso:
    return Recurso(ctx=ctx, ahora=clock.ahora(), alerta=alerta)

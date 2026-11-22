"""Usuario actual (autenticación simulada, CLAUDE.md §2) y verificación de permisos (docs/03)."""

from typing import Annotated

from fastapi import Depends, Header, HTTPException

from ..domain.permisos import Accion, Actor, Recurso, Rol, puede
from ..seed import usuarios_demo

MENSAJES = {
    Accion.ADELANTAR_RELOJ: "No tiene permiso para usar el Panel de demo.",
    Accion.REINICIAR_DEMO: "No tiene permiso para usar el Panel de demo.",
    Accion.VER_BITACORA: "No tiene permiso para usar el Panel de demo.",
    Accion.VER_ENLACES_ACTIVACION: "No tiene permiso para usar el Panel de demo.",
}
POR_DEFECTO = "No tiene permiso para esta acción."


def actor_actual(x_demo_user: Annotated[str | None, Header()] = None) -> Actor:
    if not x_demo_user:
        raise HTTPException(401, "Falta el encabezado X-Demo-User (autenticación simulada).")
    usuario = next((u for u in usuarios_demo() if u["id"] == x_demo_user), None)
    if usuario is None:
        raise HTTPException(401, "Usuario de demo desconocido.")
    return Actor(usuario["id"], Rol(usuario["rol"]))


ActorActual = Annotated[Actor, Depends(actor_actual)]


def exigir(actor: Actor, accion: Accion, recurso: Recurso, mensaje: str | None = None) -> None:
    """403 con un mensaje claro en español si la matriz de permisos no lo permite."""
    if not puede(actor, accion, recurso):
        raise HTTPException(403, mensaje or MENSAJES.get(accion, POR_DEFECTO))

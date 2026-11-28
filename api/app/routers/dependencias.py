"""Usuario actual y verificación de permisos (docs/03). En la demo, autenticación simulada (`X-Demo-User`, CLAUDE.md
§2); en modo real (P21, docs/01 §9), la sesión de la app (`Authorization: Bearer <token>`) y el aviso aceptado."""

from typing import Annotated

from fastapi import Depends, Header, HTTPException
from sqlmodel import Session

from .. import repositorio as repo
from ..config import get_settings
from ..db import get_session
from ..domain import clock
from ..domain.contexto import ContextoPersona
from ..domain.permisos import Accion, Actor, Recurso, Rol, puede
from ..models import Cuenta, SesionApp
from ..models.enums import TipoCuenta
from ..servicios import administracion
from ..servicios import cuentas as servicio_cuentas
from ..servicios.usuarios import usuarios_disponibles

MENSAJES = {
    Accion.ADELANTAR_RELOJ: "No tiene permiso para usar el Panel de demo.",
    Accion.REINICIAR_DEMO: "No tiene permiso para usar el Panel de demo.",
    Accion.VER_BITACORA: "No tiene permiso para usar el Panel de demo.",
    Accion.VER_ENLACES_ACTIVACION: "No tiene permiso para usar el Panel de demo.",
}
POR_DEFECTO = "No tiene permiso para esta acción."


BD = Annotated[Session, Depends(get_session)]


def modo_real() -> bool:
    return get_settings().modo == "real"


def cuenta_actual(
    db: BD, authorization: Annotated[str | None, Header()] = None
) -> tuple[Cuenta, SesionApp]:
    """Modo real: la cuenta de la sesión, haya o no aceptado el aviso (para leerlo, aceptarlo o cerrar sesión)."""
    token = authorization[7:].strip() if authorization and authorization.lower().startswith("bearer ") else ""
    encontrada = servicio_cuentas.sesion_de(db, token, clock.ahora_real()) if token else None
    if encontrada is None:
        raise HTTPException(401, {"motivo": "sin_sesion", "mensaje": "Inicie sesión para continuar."})
    return encontrada


CuentaActual = Annotated[tuple[Cuenta, SesionApp], Depends(cuenta_actual)]


def actor_actual(
    db: BD,
    x_demo_user: Annotated[str | None, Header()] = None,
    x_admin_token: Annotated[str | None, Header()] = None,
    authorization: Annotated[str | None, Header()] = None,
) -> Actor:
    # P18: con una sesión de administración válida, el rol es Administración (la matriz decide qué puede).
    if administracion.sesion_valida(x_admin_token):
        return Actor(administracion.ACTOR_ID, Rol.ADMINISTRACION)
    if modo_real():
        # docs/03 casos 19 y 20: sin sesión → 401 (X-Demo-User no sirve); sin el aviso vigente aceptado → 403.
        if x_admin_token and not authorization:
            raise HTTPException(401, {"motivo": "sesion_admin", "mensaje": "La sesión de administración terminó."})
        cuenta, _ = cuenta_actual(db, authorization)
        # El aviso es para los dueños de los datos (persona y familiares); Coordinación es personal del piloto.
        if cuenta.tipo != TipoCuenta.COORDINACION and not servicio_cuentas.aviso_aceptado(db, cuenta.usuario_id):
            raise HTTPException(403, {"motivo": "aviso_pendiente", "mensaje": "Falta aceptar el aviso de privacidad."})
        return Actor(cuenta.usuario_id, Rol(cuenta.tipo.value))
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

"""Lo que un familiar ve al entrar: las personas con las que tiene vínculo, su estado y, si aplica, el aviso de
revocación o de permiso vencido (docs/01 §7, docs/03). Sin datos de bienestar: esos están en /alertas y /mis."""

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlmodel import select

from ..domain import clock
from ..domain.consentimientos import ultimo_por_tipo
from ..domain.permisos import Accion, Recurso, Rol, puede
from ..models import Persona, Vinculo
from ..models.enums import EstadoVinculo, TipoConsentimiento
from .. import repositorio as repo
from ..servicios import contactos
from ..servicios import cuentas as servicio_cuentas
from .dependencias import BD, ActorActual
from .formato import iso

router = APIRouter(prefix="/familiar", tags=["familiar"])


def aviso_de_permiso(ctx, ahora) -> dict[str, str] | None:
    """Revocado → aviso de revocación; vencido → aviso con instrucciones (los arma la app)."""
    if ctx.compartir_vigente(ahora):
        return None
    fila = ultimo_por_tipo(ctx.consentimientos, TipoConsentimiento.COMPARTIR_FAMILIAR)
    if fila is None:
        return None
    if fila.revocado_en is not None:
        return {"tipo": "revocacion", "fecha": iso(fila.revocado_en)}
    return {"tipo": "permiso_vencido", "fecha": iso(fila.vence_en)}


@router.get("/personas")
def mis_personas(actor: ActorActual, db: BD) -> list[dict[str, Any]]:
    if actor.rol != Rol.FAMILIAR:
        raise HTTPException(403, "Esta vista es para familiares.")
    ahora = clock.ahora()
    salida = []
    for v in db.exec(select(Vinculo).where(Vinculo.familiar_id == actor.id)).all():
        # P24: una invitación que todavía no acepta va en /familiar/invitaciones, no entre sus personas.
        if v.estado in (EstadoVinculo.REVOCADO, EstadoVinculo.INVITADO):
            continue
        persona = db.get(Persona, v.persona_id)
        aviso, telefono = None, None
        # P21 (docs/04 §3 punto 7a): el cuidador que la registró espera a que ella lo autorice; no ve nada de ella.
        esperando = v.estado == EstadoVinculo.ACEPTADO and servicio_cuentas.registrada_por(db, v.persona_id) == actor.id
        if v.estado == EstadoVinculo.AUTORIZADO:
            ctx = repo.cargar_contexto(db, v.persona_id)
            aviso = aviso_de_permiso(ctx, ahora)
            # «Llamar a {nombre}» (P08): solo el principal con el permiso vigente (teléfono ficticio).
            if puede(actor, Accion.VER_TELEFONO, Recurso(ctx=ctx, ahora=ahora)):
                telefono = ctx.persona.telefono
        salida.append(
            {
                "persona_id": persona.id,
                "alias": persona.alias,
                "nombre_pila": persona.nombre_pila,
                "parentesco": v.parentesco,
                "estado_vinculo": v.estado.value,
                "orden": v.orden,
                "principal": v.orden == 1,
                "aviso": aviso,
                "telefono": telefono,
                "esperando": esperando,
            }
        )
    return salida


# --- Invitaciones (P24, #73): otra persona lo agregó y él ya tenía cuenta ------------------------------------------


class Respuesta(BaseModel):
    acepta: bool


@router.get("/invitaciones")
def invitaciones(actor: ActorActual, db: BD) -> list[dict[str, Any]]:
    """Quién lo agregó como contacto y espera que acepte. Solo el nombre de pila de esa persona y el parentesco que
    ella le dio: nada de su bienestar hasta que ella lo autorice, como siempre."""
    if actor.rol != Rol.FAMILIAR:
        raise HTTPException(403, "Esta vista es para familiares.")
    salida = []
    for v in contactos.invitaciones(db, actor.id):
        persona = db.get(Persona, v.persona_id)
        salida.append({"persona_id": v.persona_id, "nombre_pila": persona.nombre_pila, "parentesco": v.parentesco})
    return salida


@router.post("/invitaciones/{persona_id}")
def responder_invitacion(persona_id: str, cuerpo: Respuesta, actor: ActorActual, db: BD) -> dict[str, Any]:
    """Acepta (queda `aceptado`: la persona todavía lo autoriza) o no (queda `revocado`)."""
    if actor.rol != Rol.FAMILIAR:
        raise HTTPException(403, "Esta vista es para familiares.")
    try:
        vinculo = contactos.responder_invitacion(db, actor.id, persona_id, cuerpo.acepta, clock.ahora())
    except LookupError:
        raise HTTPException(404, "No hay una invitación de esa persona.") from None
    return {"persona_id": persona_id, "estado": vinculo.estado.value}

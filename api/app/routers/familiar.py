"""Lo que un familiar ve al entrar: las personas con las que tiene vínculo, su estado y, si aplica, el aviso de
revocación o de permiso vencido (docs/01 §7, docs/03). Sin datos de bienestar: esos están en /alertas y /mis."""

from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from ..domain import clock
from ..domain.consentimientos import ultimo_por_tipo
from ..domain.permisos import Accion, Recurso, Rol, puede
from ..models import Persona, Vinculo
from ..models.enums import EstadoVinculo, TipoConsentimiento
from .. import repositorio as repo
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
        if v.estado == EstadoVinculo.REVOCADO:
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

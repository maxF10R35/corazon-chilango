"""MIS (docs/02 §1): se calcula desde TPS y CRM, no se guarda. La API entrega datos; la app arma las frases.
El familiar principal y la propia persona lo consultan; Coordinación no (caso 4 de docs/03)."""

from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import select

from ..archivos_semilla import leer_json_semilla
from ..domain import clock, mis
from ..domain.permisos import Accion, Rol, puede
from ..domain.contexto import ESTADOS_ABIERTOS
from ..models import Alerta
from ..servicios.reloj import revisar_y_guardar
from .dependencias import BD, ActorActual, contexto, recurso

router = APIRouter(prefix="/mis", tags=["MIS"])


def _sesiones(db, actor, persona_id: str):
    ctx = contexto(db, persona_id)
    r = recurso(ctx)
    if not (puede(actor, Accion.VER_TENDENCIA, r) or puede(actor, Accion.VER_HISTORIAL_SENALES, r)):
        if actor.rol == Rol.COORDINACION:
            raise HTTPException(403, "Coordinación no ve la tendencia ni las señales.")
        raise HTTPException(403, "No tiene permiso para ver cómo ha estado esta persona.")
    return ctx.sesiones


@router.get("/tendencia/{persona_id}")
def tendencia(persona_id: str, actor: ActorActual, db: BD) -> dict[str, Any]:
    """Barras por día sin confianza y un resumen con confianza (decisión del equipo, 18/11)."""
    return mis.tendencia_semanal(_sesiones(db, actor, persona_id), clock.ahora())


@router.get("/continuidad/{persona_id}")
def continuidad(persona_id: str, actor: ActorActual, db: BD) -> dict[str, int]:
    return mis.continuidad(_sesiones(db, actor, persona_id), clock.ahora())


@router.get("/linea-base/{persona_id}")
def linea_base(persona_id: str, actor: ActorActual, db: BD) -> dict[str, Any]:
    minimos = leer_json_semilla("config_reglas.json")["linea_base"]["dias_minimos"]
    return mis.linea_base(_sesiones(db, actor, persona_id), clock.ahora(), minimos)


@router.get("/evolucion/{persona_id}")
def evolucion(persona_id: str, actor: ActorActual, db: BD) -> dict[str, int]:
    return mis.evolucion(_sesiones(db, actor, persona_id), clock.ahora())


@router.get("/pendientes")
def pendientes(actor: ActorActual, db: BD) -> dict[str, Any]:
    """Alertas abiertas donde el actor es responsable."""
    revisar_y_guardar(db)
    abiertas = db.exec(select(Alerta).where(Alerta.responsable_id == actor.id)).all()
    ids = sorted(a.id for a in abiertas if a.estado in ESTADOS_ABIERTOS)
    return {"pendientes": len(ids), "alertas": ids}

"""Alertas (docs/01 §5, docs/03). Antes de responder se aplica la revisión del reloj (vencimientos y R3)."""

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .. import repositorio as repo
from ..domain import clock
from ..domain.estados import EventoTransicion, TransicionInvalida, transicionar
from ..domain.permisos import Accion, Recurso, Rol, puede
from ..models import Alerta
from ..models.enums import TipoAccion
from ..servicios import alertas as servicio
from ..servicios.reloj import revisar_y_guardar
from .dependencias import BD, ActorActual

router = APIRouter(prefix="/alertas", tags=["alertas"])


@router.get("")
def listar(actor: ActorActual, db: BD) -> dict[str, list[dict[str, Any]]]:
    if actor.rol == Rol.DEMO:
        raise HTTPException(403, "El Panel de demo usa /demo/bitacora.")
    if actor.rol == Rol.ADMINISTRACION:
        raise HTTPException(403, "Administración no ve las alertas de las personas.")
    revisar_y_guardar(db)
    ahora = clock.ahora()
    vistas = [servicio.vista(db, ctx, a, actor, ahora) for ctx, a in servicio.visibles(db, actor, ahora)]
    # Abiertas primero; entre ellas, el nivel más alto (R4 inminente arriba); dentro de cada grupo, las más recientes.
    vistas.sort(key=lambda v: v["creada_en"] or "", reverse=True)
    vistas.sort(key=lambda v: (not v["abierta"], -(v["nivel"] or 0)))
    return {"alertas": vistas}


def _alerta(db, actor, alerta_id: int):
    alerta = db.get(Alerta, alerta_id)
    if alerta is None:
        raise HTTPException(404, "No existe esa alerta.")
    ctx = repo.cargar_contexto(db, alerta.persona_id)
    alerta = next(a for a in ctx.alertas if a.id == alerta_id)
    if not puede(actor, Accion.VER_ALERTA, Recurso(ctx=ctx, ahora=clock.ahora(), alerta=alerta)):
        raise HTTPException(403, "Esta alerta no le llegó, así que no puede verla.")
    return ctx, alerta


@router.get("/{alerta_id}")
def ver(alerta_id: int, actor: ActorActual, db: BD) -> dict[str, Any]:
    revisar_y_guardar(db)
    ctx, alerta = _alerta(db, actor, alerta_id)
    return servicio.detalle(db, ctx, alerta, actor, clock.ahora())


@router.post("/{alerta_id}/abrir")
def abrir(alerta_id: int, actor: ActorActual, db: BD) -> dict[str, Any]:
    """Abrir el detalle (Notificada → En revisión). Ver la lista no la abre."""
    revisar_y_guardar(db)
    ctx, alerta = _alerta(db, actor, alerta_id)
    ahora = clock.ahora()
    if not puede(actor, Accion.ABRIR_ALERTA, Recurso(ctx=ctx, ahora=ahora, alerta=alerta)):
        raise HTTPException(403, "Solo quien tiene asignada la alerta puede abrirla.")
    try:
        eventos = transicionar(alerta, EventoTransicion.ABRIR, actor.id, ahora)
    except TransicionInvalida as error:
        raise HTTPException(409, str(error)) from None
    repo.guardar_eventos(db, alerta, eventos)
    db.commit()
    return servicio.vista(db, ctx, alerta, actor, ahora)


class NuevaAccion(BaseModel):
    tipo: TipoAccion
    nota: str | None = Field(default=None, max_length=500)


@router.post("/{alerta_id}/accion", status_code=201)
def registrar(alerta_id: int, cuerpo: NuevaAccion, actor: ActorActual, db: BD) -> dict[str, Any]:
    """Llamé / Visité / Descarté (+ motivo) / No puedo atender / Intento de contacto / Llamé al 911."""
    if cuerpo.tipo not in servicio.ACCIONES:
        raise HTTPException(422, "Esa acción se registra desde su propia pantalla.")
    revisar_y_guardar(db)
    ctx, alerta = _alerta(db, actor, alerta_id)
    ahora = clock.ahora()
    servicio.registrar_accion(db, ctx, alerta, actor, cuerpo.tipo, cuerpo.nota, ahora)
    ctx = repo.cargar_contexto(db, alerta.persona_id)
    alerta = next(a for a in ctx.alertas if a.id == alerta_id)
    return servicio.vista(db, ctx, alerta, actor, ahora)

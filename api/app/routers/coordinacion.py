"""Perfil de Coordinación (P09): nombre y horario de cobertura con el reloj simulado. Fuera de horario solo se
informa cuándo vuelve a haber servicio; las alertas y sus plazos no cambian (decisión del equipo en P09)."""

from typing import Any

from fastapi import APIRouter, HTTPException
from sqlmodel import col, select

from .. import repositorio as repo
from ..domain import clock
from ..domain.config_reglas import cargar_config
from ..domain.horario import DIAS, en_horario, leer_horario, proxima_apertura
from ..domain.indicadores import indicadores
from ..domain.permisos import Accion, Recurso
from ..models import Coordinador, EventoAlerta
from ..models.enums import EstadoAlerta, TipoConsentimiento
from .dependencias import BD, ActorActual, exigir
from .formato import iso

router = APIRouter(prefix="/coordinacion", tags=["coordinacion"])


@router.get("")
def perfil(actor: ActorActual, db: BD) -> dict[str, Any]:
    ahora = clock.ahora()
    exigir(actor, Accion.VER_HORARIO_COORDINACION, Recurso(ctx=None, ahora=ahora), "Solo Coordinación consulta su horario.")
    coordinador = db.get(Coordinador, actor.id)
    if coordinador is None:
        raise HTTPException(404, "No existe esa coordinación.")
    horario = leer_horario(coordinador.horario_cobertura)
    return {
        "id": coordinador.id,
        "nombre": coordinador.nombre,
        # Los 7 días (lunes = 1); sin servicio, desde y hasta en null. La app arma "Lunes a viernes, de 9:00 a 18:00".
        "horario": [
            {
                "dia": dia,
                "desde": horario[dia].desde.strftime("%H:%M") if dia in horario else None,
                "hasta": horario[dia].hasta.strftime("%H:%M") if dia in horario else None,
            }
            for dia in sorted(DIAS.values())
        ],
        "en_horario": en_horario(horario, ahora),
        "abre_en": iso(proxima_apertura(horario, ahora)),
    }


@router.get("/indicadores")
def indicadores_de_coordinacion(actor: ActorActual, db: BD) -> dict[str, Any]:
    """Pieza 4 del docente (P24, #75): atendidas en plazo, tiempo medio de cierre y alertas que llegan a Coordinación,
    por nivel y por semana. Agregados, sin nombres ni ids, solo de personas que hoy tienen el permiso de aviso a esta
    Coordinación; con menos de 5 alertas en una celda, la cifra va en null."""
    ahora = clock.ahora()
    exigir(actor, Accion.VER_HORARIO_COORDINACION, Recurso(ctx=None, ahora=ahora), "Solo Coordinación ve sus indicadores.")
    contextos = [
        ctx for ctx in repo.cargar_contextos(db)
        if ctx.coordinador_id == actor.id and ctx.vigente(TipoConsentimiento.ESCALAMIENTO_COORDINACION, ahora)
    ]
    alertas = [a for ctx in contextos for a in ctx.alertas]
    ids = [a.id for a in alertas]
    a_coordinacion = set(
        db.exec(
            select(EventoAlerta.alerta_id).where(
                EventoAlerta.a_estado == EstadoAlerta.PENDIENTE_SEGUIMIENTO_HUMANO, col(EventoAlerta.alerta_id).in_(ids)
            )
        ).all()
    ) if ids else set()
    return indicadores(alertas, a_coordinacion, ahora, cargar_config())

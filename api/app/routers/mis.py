"""MIS (docs/02 §1): se calcula desde TPS y CRM, no se guarda. La API entrega datos; la app arma las frases.
El familiar principal y la propia persona lo consultan; Coordinación no (caso 4 de docs/03)."""

from typing import Annotated, Any

from fastapi import APIRouter, HTTPException, Query
from sqlmodel import col, select

from ..archivos_semilla import leer_json_semilla
from ..domain import clock, mis
from ..domain.eventos import eventos as calcular_eventos
from ..domain.permisos import Accion, Rol, puede
from ..domain.contexto import ESTADOS_ABIERTOS
from ..domain.estados import SISTEMA
from ..models import Alerta, Coordinador, EventoAlerta, Familiar, Medicamento, TomaMedicamento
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


Dias = Annotated[int, Query(description="14 o 28: 2 o 4 semanas")]
Semanas = Annotated[int, Query(description="2 o 4")]


def _uno_de(valor: int, permitidos: tuple[int, ...], nombre: str) -> int:
    if valor not in permitidos:
        raise HTTPException(422, {"motivo": "periodo", "campos": [nombre]})
    return valor


@router.get("/senales/{persona_id}")
def senales(persona_id: str, actor: ActorActual, db: BD, dias: Dias = 14) -> dict[str, Any]:
    """P19, panel: la señal de cada día de las últimas 2 o 4 semanas (sin confianza)."""
    return mis.senales_periodo(_sesiones(db, actor, persona_id), clock.ahora(), _uno_de(dias, (14, 28), "dias"))


@router.get("/continuidad-semanal/{persona_id}")
def continuidad_semanal(persona_id: str, actor: ActorActual, db: BD, semanas: Semanas = 2) -> dict[str, Any]:
    """P19, panel: días con plática en cada una de las últimas 2 o 4 semanas."""
    return mis.continuidad_semanal(_sesiones(db, actor, persona_id), clock.ahora(), _uno_de(semanas, (2, 4), "semanas"))


@router.get("/eventos/{persona_id}")
def eventos(persona_id: str, actor: ActorActual, db: BD, dias: Dias = 14) -> dict[str, Any]:
    """P19, «Eventos de {nombre}»: solo el familiar principal (docs/03 caso 16). Sin texto de pláticas ni notas."""
    _uno_de(dias, (14, 28), "dias")
    revisar_y_guardar(db)
    ctx = contexto(db, persona_id)
    r = recurso(ctx)
    if not puede(actor, Accion.VER_TENDENCIA, r):
        raise HTTPException(403, "Solo el familiar principal ve los eventos.")
    ids = [a.id for a in ctx.alertas]
    eventos_alerta = db.exec(select(EventoAlerta).where(col(EventoAlerta.alerta_id).in_(ids))).all() if ids else []
    con_medicamentos = puede(actor, Accion.VER_MEDICAMENTOS, r)
    meds, tomas = [], []
    if con_medicamentos:
        meds = db.exec(select(Medicamento).where(Medicamento.persona_id == persona_id)).all()
        meds_ids = [m.id for m in meds]
        tomas = db.exec(select(TomaMedicamento).where(col(TomaMedicamento.medicamento_id).in_(meds_ids))).all() if meds_ids else []

    nombres: dict[str, dict[str, Any]] = {}

    def quien(actor_id: str) -> dict[str, Any]:
        if actor_id not in nombres:
            if actor_id == persona_id:
                nombres[actor_id] = {"tipo": "persona", "nombre": None}
            elif actor_id == SISTEMA or not actor_id:
                nombres[actor_id] = {"tipo": "sistema", "nombre": None}
            elif db.get(Coordinador, actor_id) is not None:
                nombres[actor_id] = {"tipo": "coordinacion", "nombre": None}
            else:
                familiar = db.get(Familiar, actor_id)
                nombres[actor_id] = {"tipo": "familiar", "nombre": familiar.nombre_pila if familiar else None}
        return nombres[actor_id]

    lista = calcular_eventos(ctx, clock.ahora(), dias, eventos_alerta, quien, meds, tomas, con_medicamentos)
    return {"eventos": lista, "con_medicamentos": con_medicamentos}


@router.get("/pendientes")
def pendientes(actor: ActorActual, db: BD) -> dict[str, Any]:
    """Alertas abiertas donde el actor es responsable."""
    revisar_y_guardar(db)
    abiertas = db.exec(select(Alerta).where(Alerta.responsable_id == actor.id)).all()
    ids = sorted(a.id for a in abiertas if a.estado in ESTADOS_ABIERTOS)
    return {"pendientes": len(ids), "alertas": ids}

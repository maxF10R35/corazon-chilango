"""Alertas vistas por cada rol y las acciones sobre ellas (docs/01 §5, docs/03). Lo que cada actor ve sale de
permisos.puede(): Coordinación ve el teléfono solo en Pendiente y el domicilio solo en nivel 4."""

import re
from datetime import datetime
from typing import Any

from fastapi import HTTPException
from sqlmodel import Session, col, select

from .. import repositorio as repo
from ..domain.config_reglas import cargar_config
from ..domain.contexto import ESTADOS_ABIERTOS, ContextoPersona
from ..domain.estados import SISTEMA, EventoTransicion, TransicionInvalida, transicionar
from ..domain.permisos import Accion, Actor, Recurso, puede
from ..domain.plazos import vence_en
from ..models import AccionFamiliar, Alerta, Coordinador, EventoAlerta, Familiar, Persona
from ..models.enums import EstadoAlerta, TipoAccion, TipoConsentimiento, TipoResponsable
from ..routers.formato import iso

# Qué permiso pide cada acción y qué transición provoca (None = solo queda registrada).
ACCIONES: dict[TipoAccion, tuple[Accion, EventoTransicion | None]] = {
    TipoAccion.LLAME: (Accion.ATENDER_ALERTA, EventoTransicion.ATENDER),
    TipoAccion.VISITE: (Accion.ATENDER_ALERTA, EventoTransicion.ATENDER),
    TipoAccion.DESCARTE: (Accion.ATENDER_ALERTA, EventoTransicion.DESCARTAR),
    TipoAccion.NO_PUEDO_ATENDER: (Accion.NO_PUEDO_ATENDER, EventoTransicion.NO_PUEDO_ATENDER),
    TipoAccion.INTENTO_CONTACTO: (Accion.ATENDER_ALERTA, None),
    TipoAccion.LLAMO_911: (Accion.REGISTRAR_LLAMADA_911, None),
}
_R5_NOMBRE = re.compile(r"pidió agregar a (.+)$")


def _nombre(db: Session, tipo: TipoResponsable | None, responsable_id: str | None) -> str | None:
    if responsable_id is None:
        return None
    if tipo == TipoResponsable.COORDINACION:
        return "Coordinación"
    familiar = db.get(Familiar, responsable_id)
    return familiar.nombre_pila if familiar else responsable_id


def actor_de(db: Session, actor_id: str | None) -> dict[str, str | None]:
    """Quién hizo algo en la alerta, como datos (P08): la app arma «Ana marcó…», nunca muestra IDs."""
    if actor_id is None or actor_id == SISTEMA:
        return {"actor_tipo": "sistema", "actor_nombre": None}
    if (familiar := db.get(Familiar, actor_id)) is not None:
        return {"actor_tipo": "familiar", "actor_nombre": familiar.nombre_pila}
    if (persona := db.get(Persona, actor_id)) is not None:
        return {"actor_tipo": "persona", "actor_nombre": persona.nombre_pila}
    if db.get(Coordinador, actor_id) is not None:
        return {"actor_tipo": "coordinacion", "actor_nombre": None}
    return {"actor_tipo": "sistema", "actor_nombre": None}


def visibles(db: Session, actor: Actor, ahora: datetime) -> list[tuple[ContextoPersona, Alerta]]:
    return [
        (ctx, alerta)
        for ctx in repo.cargar_contextos(db)
        for alerta in ctx.alertas
        if puede(actor, Accion.VER_ALERTA, Recurso(ctx=ctx, ahora=ahora, alerta=alerta))
    ]


def vista(db: Session, ctx: ContextoPersona, alerta: Alerta, actor: Actor, ahora: datetime) -> dict[str, Any]:
    r = Recurso(ctx=ctx, ahora=ahora, alerta=alerta)
    abierta = alerta.estado in ESTADOS_ABIERTOS
    vence = vence_en(alerta, cargar_config()) if abierta and alerta.estado != EstadoAlerta.NUEVA else None
    cadena = ctx.cadena_para(alerta, ahora)
    recibieron = [x.id for x in cadena[: max(alerta.posicion_cadena, -1) + 1] if x.tipo == TipoResponsable.FAMILIAR]
    recibieron += [f for f in alerta.notificados_adicionales if f not in recibieron]
    salida: dict[str, Any] = {
        "id": alerta.id,
        "persona_id": ctx.persona_id,
        "persona_alias": ctx.persona.alias,
        "persona_nombre_pila": ctx.persona.nombre_pila,
        "regla": alerta.regla.value,
        "nivel": int(alerta.nivel) if alerta.nivel is not None else None,
        "estado": alerta.estado.value,
        "abierta": abierta,
        "responsable": None
        if alerta.responsable_id is None
        else {
            "tipo": alerta.responsable_tipo.value,
            "id": alerta.responsable_id,
            "nombre": _nombre(db, alerta.responsable_tipo, alerta.responsable_id),
        },
        "recibieron": [{"id": f, "nombre": _nombre(db, TipoResponsable.FAMILIAR, f)} for f in recibieron],
        "creada_en": iso(alerta.creada_en),
        "inicio_responsable": iso(alerta.inicio_responsable),
        "vence_en": iso(vence),
        "segundos_restantes": int((vence - ahora).total_seconds()) if vence else None,
        "cerrada_en": iso(alerta.cerrada_en),
        "cerrada_por": alerta.cerrada_por,
        "motivo_cierre": alerta.motivo_cierre,
        "acciones_permitidas": [t.value for t, (accion, _) in ACCIONES.items() if puede(actor, accion, r)]
        + (["abrir"] if puede(actor, Accion.ABRIR_ALERTA, r) else []),
        "contacto_solicitado": _contacto_solicitado(db, alerta),
    }
    if puede(actor, Accion.VER_TELEFONO, r):
        salida["telefono"] = ctx.persona.telefono
    if puede(actor, Accion.VER_DOMICILIO, r):
        salida["domicilio_emergencia"] = ctx.persona.domicilio_emergencia
    if actor.rol.value == "coordinacion":
        salida["intentos"] = sum(
            1 for a in ctx.acciones if a.alerta_id == alerta.id and a.tipo == TipoAccion.INTENTO_CONTACTO
        )
    return salida


def _contacto_solicitado(db: Session, alerta: Alerta) -> str | None:
    """R5: el nombre que la persona confirmó (excepción aprobada en docs/02), guardado en el motivo de creación."""
    if alerta.regla.value != "R5":
        return None
    creacion = db.exec(
        select(EventoAlerta).where(EventoAlerta.alerta_id == alerta.id).order_by(col(EventoAlerta.id))
    ).first()
    coincidencia = _R5_NOMBRE.search(creacion.motivo or "") if creacion else None
    return coincidencia.group(1) if coincidencia else None


def detalle(db: Session, ctx: ContextoPersona, alerta: Alerta, actor: Actor, ahora: datetime) -> dict[str, Any]:
    eventos = db.exec(
        select(EventoAlerta).where(EventoAlerta.alerta_id == alerta.id).order_by(col(EventoAlerta.fecha), col(EventoAlerta.id))
    ).all()
    acciones = [a for a in ctx.acciones if a.alerta_id == alerta.id]
    return {
        **vista(db, ctx, alerta, actor, ahora),
        "eventos": [
            {
                "fecha": iso(e.fecha),
                "de_estado": e.de_estado.value if e.de_estado else None,
                "a_estado": e.a_estado.value,
                "actor_id": e.actor_id,
                **actor_de(db, e.actor_id),
                "motivo": e.motivo,
            }
            for e in eventos
        ],
        "acciones": [
            {"tipo": a.tipo.value, "actor_id": a.actor_id, **actor_de(db, a.actor_id), "nota": a.nota, "fecha": iso(a.fecha)}
            for a in sorted(acciones, key=lambda a: a.fecha)
        ],
    }


def registrar_accion(
    db: Session, ctx: ContextoPersona, alerta: Alerta, actor: Actor, tipo: TipoAccion, nota: str | None, ahora: datetime
) -> None:
    permiso, transicion = ACCIONES[tipo]
    if not puede(actor, permiso, Recurso(ctx=ctx, ahora=ahora, alerta=alerta)):
        raise HTTPException(403, "No puede registrar esa acción en esta alerta.")
    if tipo == TipoAccion.DESCARTE and not (nota and nota.strip()):
        raise HTTPException(422, "Para descartar, escriba el motivo.")
    asignada = alerta.responsable_tipo == TipoResponsable.FAMILIAR and alerta.responsable_id == actor.id
    if tipo == TipoAccion.NO_PUEDO_ATENDER and not asignada:
        transicion = None  # #69: no la tenía asignada; queda registrado, sigue con quien la tiene y se le salta después
    eventos = []
    if transicion is not None:
        try:
            eventos = transicionar(
                alerta,
                transicion,
                actor.id,
                ahora,
                motivo=nota or tipo.value,
                cadena=ctx.cadena_para(alerta, ahora),
                saltar=ctx.no_pueden(alerta),
            )
        except TransicionInvalida as error:
            raise HTTPException(409, str(error)) from None
    db.add(AccionFamiliar(alerta_id=alerta.id, actor_id=actor.id, tipo=tipo, nota=nota, fecha=ahora))
    repo.guardar_eventos(db, alerta, eventos)
    db.commit()


def solicitar_apoyo(db: Session, ctx: ContextoPersona, actor: Actor, ahora: datetime) -> Alerta:
    """"Solicitar apoyo humano" (decisiones del equipo en P05 y P08): la alerta abierta pasa de inmediato a
    Coordinación, y solo a Coordinación: no se suma a nadie más de la familia."""
    if not puede(actor, Accion.SOLICITAR_APOYO, Recurso(ctx=ctx, ahora=ahora)):
        raise HTTPException(403, "Solo el familiar principal puede pedir apoyo humano.")
    abierta = ctx.alerta_abierta
    if abierta is None:
        raise HTTPException(409, "No hay una alerta abierta para pedir apoyo.")
    if not ctx.vigente(TipoConsentimiento.ESCALAMIENTO_COORDINACION, ahora):
        raise HTTPException(409, "La persona no autorizó el aviso a Coordinación.")
    eventos = []
    if abierta.estado != EstadoAlerta.PENDIENTE_SEGUIMIENTO_HUMANO:
        eventos = transicionar(
            abierta,
            EventoTransicion.APOYO_HUMANO,
            SISTEMA,
            ahora,
            cadena=ctx.cadena_para(abierta, ahora),
            motivo=f"{actor.id} solicitó apoyo humano",
        )
    db.add(AccionFamiliar(alerta_id=abierta.id, actor_id=actor.id, tipo=TipoAccion.SOLICITO_APOYO, fecha=ahora))
    repo.guardar_eventos(db, abierta, eventos)
    db.commit()
    return abierta

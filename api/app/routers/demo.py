"""Panel de demo (docs/04 §3). Solo se registra con MODO=demo y solo lo usa el usuario DEMO,
salvo la lista de usuarios, que el login necesita sin encabezado."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, col, select

from ..db import get_session
from ..domain import clock
from ..domain.permisos import Accion, Recurso
from ..models import Alerta, EventoAlerta, EventoTecnico, Familiar, Persona, Sesion, Vinculo
from ..seed import cargar_semilla
from ..servicios import contactos
from ..servicios.alertas import actor_de
from ..servicios.reloj import proximo_vencimiento, revisar_y_guardar
from ..servicios.usuarios import usuarios_disponibles
from . import sesiones as router_sesiones
from .dependencias import ActorActual, exigir

router = APIRouter(prefix="/demo", tags=["demo"])
BD = Annotated[Session, Depends(get_session)]


def _panel(actor, accion: Accion) -> None:
    exigir(actor, accion, Recurso(ctx=None, ahora=clock.ahora()))


class Adelanto(BaseModel):
    horas: float = Field(gt=0, le=24 * 30)


def _iso(fecha) -> str:
    return clock.en_cdmx(fecha).isoformat()


@router.get("/usuarios")
def listar_usuarios_demo(db: BD) -> list[dict[str, Any]]:
    """Usuarios ficticios para la autenticación simulada (igual que GET /auth/demo)."""
    return usuarios_disponibles(db)


@router.post("/reset")
def reiniciar_demo(actor: ActorActual, db: BD) -> dict[str, Any]:
    """Reinicia el reloj simulado, vuelve a cargar la semilla y olvida las pláticas en curso."""
    _panel(actor, Accion.REINICIAR_DEMO)
    clock.reiniciar()
    conteos = cargar_semilla(db)
    router_sesiones.servicio.reiniciar()
    contactos.vaciar_buzon()
    return {"reloj": _iso(clock.ahora()), "conteos": conteos}


@router.get("/reloj")
def ver_reloj(actor: ActorActual) -> dict[str, str]:
    _panel(actor, Accion.ADELANTAR_RELOJ)
    return {"ahora": _iso(clock.ahora())}


@router.post("/reloj")
def adelantar_reloj(adelanto: Adelanto, actor: ActorActual, db: BD) -> dict[str, Any]:
    _panel(actor, Accion.ADELANTAR_RELOJ)
    clock.adelantar(adelanto.horas)
    resultado = revisar_y_guardar(db)
    return {"ahora": _iso(clock.ahora()), "eventos_aplicados": len(resultado.eventos)}


@router.post("/reloj/proximo-vencimiento")
def ir_al_proximo_vencimiento(actor: ActorActual, db: BD) -> dict[str, Any]:
    _panel(actor, Accion.ADELANTAR_RELOJ)
    revisar_y_guardar(db)
    destino = proximo_vencimiento(db)
    if destino is None:
        raise HTTPException(409, "No hay vencimientos pendientes.")
    clock.fijar(max(destino, clock.ahora()))
    resultado = revisar_y_guardar(db)
    return {"ahora": _iso(clock.ahora()), "eventos_aplicados": len(resultado.eventos)}


@router.get("/bitacora")
def bitacora(actor: ActorActual, db: BD) -> dict[str, list[dict[str, Any]]]:
    """Eventos de alerta (con quién hizo cada cambio), pláticas y eventos técnicos, en orden. De las pláticas solo
    los campos que se guardan (CLAUDE.md, regla 1): el texto no existe en la BD."""
    _panel(actor, Accion.VER_BITACORA)
    alias = {p.id: p.alias for p in db.exec(select(Persona)).all()}
    reglas = {a.id: a for a in db.exec(select(Alerta)).all()}
    eventos = db.exec(select(EventoAlerta).order_by(col(EventoAlerta.fecha), col(EventoAlerta.id))).all()
    sesiones = db.exec(select(Sesion).order_by(col(Sesion.inicio), col(Sesion.id))).all()
    tecnicos = db.exec(select(EventoTecnico).order_by(col(EventoTecnico.fecha), col(EventoTecnico.id))).all()
    return {
        "alertas": [
            {
                "fecha": _iso(e.fecha),
                "alerta_id": e.alerta_id,
                "persona_id": reglas[e.alerta_id].persona_id,
                "persona_alias": alias.get(reglas[e.alerta_id].persona_id),
                "regla": reglas[e.alerta_id].regla.value,
                "de_estado": e.de_estado.value if e.de_estado else None,
                "a_estado": e.a_estado.value,
                "actor_id": e.actor_id,
                **actor_de(db, e.actor_id),
                "motivo": e.motivo,
            }
            for e in eventos
        ],
        "sesiones": [
            {
                "fecha": _iso(s.inicio),
                "persona_id": s.persona_id,
                "persona_alias": alias.get(s.persona_id),
                "duracion_seg": s.duracion_seg,
                "consentimiento_aplicado": s.consentimiento_aplicado,
                "etiqueta": s.etiqueta.value,
                "confianza": s.confianza.value,
                "subsenales": list(s.subsenales),
                "senal_apertura": s.senal_apertura.value if s.senal_apertura else None,
                "senal_cierre": s.senal_cierre.value if s.senal_cierre else None,
                "hubo_malestar_fisico": s.hubo_malestar_fisico,
                "version_clasificador": s.version_clasificador,
                "experimental": s.experimental,
                "corregida_por_persona": s.corregida_por_persona,
                "regla_alerta": s.regla_alerta.value,
                "alerta_id": s.alerta_id,
            }
            for s in sesiones
        ],
        "tecnicos": [
            {
                "fecha": _iso(t.fecha),
                "persona_id": t.persona_id,
                "persona_alias": alias.get(t.persona_id),
                "tipo": t.tipo.value,
                "motivo": t.motivo,
            }
            for t in tecnicos
        ],
    }


@router.get("/enlaces")
def enlaces_de_activacion(actor: ActorActual, db: BD) -> list[dict[str, Any]]:
    """Correos simulados con el enlace de activación de cada contacto nuevo (en la demo no se envían correos):
    para quién es, de quién es contacto y si el enlace sigue sin usar, ya se usó o venció."""
    _panel(actor, Accion.VER_ENLACES_ACTIVACION)
    ahora = clock.ahora()
    enlaces = []
    for correo in contactos.BUZON:
        familiar = db.get(Familiar, correo["familiar_id"])
        vinculo = db.exec(select(Vinculo).where(Vinculo.familiar_id == correo["familiar_id"])).first()
        persona = db.get(Persona, vinculo.persona_id) if vinculo else None
        enlaces.append(
            {
                **correo,
                "nombre_pila": familiar.nombre_pila if familiar else None,
                "parentesco": vinculo.parentesco if vinculo else None,
                "persona_alias": persona.alias if persona else None,
                "estado": contactos.estado_del_enlace(db, correo["token"], ahora),
            }
        )
    return enlaces

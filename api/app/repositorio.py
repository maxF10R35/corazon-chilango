"""Lectura y escritura en la BD. El dominio no consulta la BD: aquí se arma su contexto y se guarda lo que devuelve."""

from collections.abc import Iterable
from datetime import datetime

from sqlmodel import Session, col, select

from .domain.cadena import Responsable
from .domain.contexto import ContextoPersona
from .domain.familiares import FamiliarConocido
from .domain.reglas import ResultadoDisparo
from .models import (
    AceptacionAviso,
    AccionFamiliar,
    Alerta,
    Consentimiento,
    Coordinador,
    Cuenta,
    EventoAlerta,
    EventoTecnico,
    Familiar,
    Persona,
    RasgoFicha,
    Sesion,
    Vinculo,
)
from .models.enums import CampoFicha, EstadoRasgo, EstadoVinculo, TipoEventoTecnico, TipoResponsable
from .models.sistema import AjusteSistema
from .servicios import push


def cargar_contextos(db: Session) -> list[ContextoPersona]:
    return [cargar_contexto(db, persona.id) for persona in db.exec(select(Persona)).all()]


def cargar_contexto(db: Session, persona_id: str) -> ContextoPersona:
    persona = db.get(Persona, persona_id)
    if persona is None:
        raise LookupError(persona_id)
    alertas = list(db.exec(select(Alerta).where(Alerta.persona_id == persona_id)).all())
    ids = [a.id for a in alertas]
    acciones = (
        list(db.exec(select(AccionFamiliar).where(col(AccionFamiliar.alerta_id).in_(ids))).all())
        if ids
        else []
    )
    coordinador = db.exec(select(Coordinador)).first()
    borrados = db.exec(
        select(EventoTecnico.fecha).where(
            EventoTecnico.persona_id == persona_id, EventoTecnico.tipo == TipoEventoTecnico.HISTORIAL_BORRADO
        )
    ).all()
    cuenta = db.exec(select(Cuenta).where(Cuenta.usuario_id == persona_id)).first()  # P21: solo en modo real
    return ContextoPersona(
        persona=persona,
        vinculos=list(db.exec(select(Vinculo).where(Vinculo.persona_id == persona_id)).all()),
        consentimientos=list(
            db.exec(
                select(Consentimiento)
                .where(Consentimiento.persona_id == persona_id)
                .order_by(col(Consentimiento.id))
            ).all()
        ),
        sesiones=list(db.exec(select(Sesion).where(Sesion.persona_id == persona_id)).all()),
        alertas=alertas,
        acciones=acciones,
        coordinador_id=coordinador.id if coordinador else None,
        historial_borrado_en=max(borrados) if borrados else None,
        registrada_por=cuenta.creada_por if cuenta else None,
        persona_entro=cuenta is not None
        and db.exec(select(AceptacionAviso).where(AceptacionAviso.usuario_id == persona_id)).first() is not None,
    )


def nombre_para_cochi(db: Session, persona: Persona) -> str:
    """Nombre preferido confirmado en la ficha; si no hay, el nombre de pila."""
    rasgo = db.exec(
        select(RasgoFicha).where(
            RasgoFicha.persona_id == persona.id,
            RasgoFicha.campo == CampoFicha.NOMBRE_PREFERIDO,
            RasgoFicha.estado == EstadoRasgo.CONFIRMADO,
        )
    ).first()
    return rasgo.valor if rasgo else persona.nombre_pila


def _como_lo_llama(vinculo: Vinculo) -> tuple[str, ...]:
    """P24: los apodos de este vínculo y el nombre con que esta persona lo dio de alta (no los de otra persona)."""
    nombres = list(vinculo.apodos)
    if vinculo.nombre_dado and vinculo.nombre_dado not in nombres:
        nombres.append(vinculo.nombre_dado)
    return tuple(nombres)


def familiares_conocidos(db: Session, ctx: ContextoPersona, ahora: datetime) -> list[FamiliarConocido]:
    """Familiares autorizados, en orden de jerarquía, con sus apodos (para resolver menciones)."""
    conocidos = []
    for responsable in ctx.familiares(ahora):
        familiar = db.get(Familiar, responsable.id)
        vinculo = ctx.vinculo_de(responsable.id)
        conocidos.append(FamiliarConocido(familiar.id, familiar.nombre_pila, vinculo.parentesco, _como_lo_llama(vinculo)))
    return conocidos


def familiares_sin_acceso(db: Session, ctx: ContextoPersona) -> list[FamiliarConocido]:
    """P22 (#54): los de su lista que todavía no reciben avisos (invitados o con cuenta activada, sin autorizar)."""
    salida = []
    for vinculo in ctx.vinculos:
        if vinculo.estado in (EstadoVinculo.ACEPTADO, EstadoVinculo.INVITADO):
            familiar = db.get(Familiar, vinculo.familiar_id)
            salida.append(FamiliarConocido(familiar.id, familiar.nombre_pila, vinculo.parentesco, _como_lo_llama(vinculo)))
    return salida


def nombre_de(db: Session, responsable_id: str | None, tipo: TipoResponsable | None) -> str:
    if tipo == TipoResponsable.COORDINACION or responsable_id is None:
        return "la Coordinación del programa"
    familiar = db.get(Familiar, responsable_id)
    return familiar.nombre_pila if familiar else responsable_id


def primera_persona(ctx: ContextoPersona, alerta: Alerta, ahora: datetime) -> Responsable | None:
    cadena = ctx.cadena_para(alerta, ahora)
    return cadena[0] if cadena else None


def guardar_disparo(db: Session, resultado: ResultadoDisparo) -> None:
    """Inserta la alerta nueva (si la hay) y sus eventos, ya con `alerta_id`."""
    if resultado.nueva:
        db.add(resultado.alerta)
        db.flush()
    guardar_eventos(db, resultado.alerta, resultado.eventos)


def guardar_eventos(db: Session, alerta: Alerta, eventos: Iterable[EventoAlerta]) -> None:
    """Toda transición de una alerta pasa por aquí. P23: también apunta los avisos push de quien la acaba de recibir;
    salen cuando la sesión confirma (`servicios/push.py`)."""
    eventos = list(eventos)
    for evento in eventos:
        evento.alerta_id = alerta.id
        db.add(evento)
    db.add(alerta)
    if eventos:
        push.anotar(db, cargar_contexto(db, alerta.persona_id), alerta, eventos[-1].fecha)


def ficha_confirmada(db: Session, persona_id: str) -> dict[str, str]:
    """Lo que la persona confirmó de sí misma (docs/09 §3): lo único de la ficha que recibe Cochi con IA."""
    rasgos = db.exec(
        select(RasgoFicha)
        .where(RasgoFicha.persona_id == persona_id, RasgoFicha.estado == EstadoRasgo.CONFIRMADO)
        .order_by(RasgoFicha.id)
    ).all()
    # P20: todos los confirmados de un campo, en el orden en que se agregaron (antes solo quedaba el último).
    por_campo: dict[str, list[str]] = {}
    for r in rasgos:
        por_campo.setdefault(r.campo.value, []).append(r.valor)
    # Nombre y trato tienen un solo valor (se reemplazan al agregarse); si quedara más de uno, vale el último.
    return {c: v[-1] if c in ("nombre_preferido", "trato") else "; ".join(v) for c, v in por_campo.items()}


# --- Interruptores de la IA (P18) ----------------------------------------------------------------------------------

INTERRUPTORES = ("cochi_ia", "clasificador_ia")


def interruptores(db: Session, por_omision: dict[str, bool]) -> dict[str, bool]:
    """El valor vigente de cada interruptor: la última fila de su clave o, sin ninguna, el de omisión (api/.env)."""
    vigentes = dict(por_omision)
    for fila in db.exec(select(AjusteSistema).order_by(col(AjusteSistema.id))).all():
        vigentes[fila.clave] = fila.valor
    return {clave: bool(vigentes.get(clave, False)) for clave in INTERRUPTORES}


def guardar_interruptor(db: Session, clave: str, valor: bool, actor_id: str, fecha: datetime) -> AjusteSistema:
    if clave not in INTERRUPTORES:
        raise ValueError(clave)
    fila = AjusteSistema(clave=clave, valor=valor, fecha=fecha, actor_id=actor_id)
    db.add(fila)
    db.commit()
    db.refresh(fila)
    return fila


def historial_interruptores(db: Session, limite: int = 20) -> list[AjusteSistema]:
    return list(db.exec(select(AjusteSistema).order_by(col(AjusteSistema.id).desc()).limit(limite)).all())


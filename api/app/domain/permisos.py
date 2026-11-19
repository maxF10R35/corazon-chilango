"""Matriz de permisos (docs/03): puede(actor, accion, recurso) -> bool."""

from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum

from ..models import Alerta
from ..models.enums import (
    EstadoAlerta,
    EstadoVinculo,
    TipoAccion,
    TipoConsentimiento,
    TipoResponsable,
)
from .contexto import ContextoPersona
from .estados import CON_ACCION_HUMANA, VENCIBLES


class Rol(StrEnum):
    PERSONA_MAYOR = "persona_mayor"
    FAMILIAR = "familiar"
    COORDINACION = "coordinacion"
    DEMO = "demo"


class Accion(StrEnum):
    VER_TENDENCIA = "ver_tendencia"
    VER_HISTORIAL_SENALES = "ver_historial_senales"
    VER_ALERTAS = "ver_alertas"
    VER_ALERTA = "ver_alerta"
    VER_TELEFONO = "ver_telefono"
    ABRIR_ALERTA = "abrir_alerta"
    ATENDER_ALERTA = "atender_alerta"  # Llamé / Visité / Descarté
    NO_PUEDO_ATENDER = "no_puedo_atender"
    SOLICITAR_APOYO = "solicitar_apoyo"
    VER_MEDICAMENTOS = "ver_medicamentos"
    GESTIONAR_MEDICAMENTOS = "gestionar_medicamentos"
    MODIFICAR_CONSENTIMIENTO = "modificar_consentimiento"
    MODIFICAR_PAUSA = "modificar_pausa"
    MARCAR_NO_ERA_ASI = "marcar_no_era_asi"
    RESPONDER_SOLICITUD = "responder_solicitud"
    SOLICITAR_ACCESO = "solicitar_acceso"
    ADELANTAR_RELOJ = "adelantar_reloj"
    REINICIAR_DEMO = "reiniciar_demo"
    VER_BITACORA = "ver_bitacora"


@dataclass(frozen=True)
class Actor:
    id: str
    rol: Rol


@dataclass(frozen=True)
class Recurso:
    """Sobre qué persona (y opcionalmente qué alerta) se pregunta, y a qué hora del reloj."""

    ctx: ContextoPersona | None
    ahora: datetime
    alerta: Alerta | None = None


A = Accion
_DEMO = frozenset({A.ADELANTAR_RELOJ, A.REINICIAR_DEMO, A.VER_BITACORA})
_PERSONA = frozenset(
    {
        A.VER_HISTORIAL_SENALES,
        A.VER_ALERTAS,
        A.VER_MEDICAMENTOS,
        A.GESTIONAR_MEDICAMENTOS,
        A.MODIFICAR_CONSENTIMIENTO,
        A.MODIFICAR_PAUSA,
        A.MARCAR_NO_ERA_ASI,
        A.RESPONDER_SOLICITUD,
    }
)


def puede(actor: Actor, accion: Accion, recurso: Recurso) -> bool:
    if accion in _DEMO:
        return actor.rol == Rol.DEMO
    if actor.rol == Rol.DEMO or recurso.ctx is None:
        return False
    if recurso.alerta is not None and recurso.alerta.persona_id != recurso.ctx.persona_id:
        return False
    match actor.rol:
        case Rol.PERSONA_MAYOR:
            return _persona(actor, accion, recurso)
        case Rol.FAMILIAR:
            return _familiar(actor, accion, recurso)
        case Rol.COORDINACION:
            return _coordinacion(actor, accion, recurso)
    return False


def _persona(actor: Actor, accion: Accion, r: Recurso) -> bool:
    if actor.id != r.ctx.persona_id:
        return False
    if accion == A.VER_ALERTA:
        return r.alerta is not None
    return accion in _PERSONA  # revoca accesos, pero nunca cierra alertas


def _familiar(actor: Actor, accion: Accion, r: Recurso) -> bool:
    ctx = r.ctx
    vinculo = ctx.vinculo_de(actor.id)
    if accion == A.SOLICITAR_ACCESO:
        return vinculo is None or vinculo.estado == EstadoVinculo.REVOCADO
    # Solo un vínculo autorizado y con permiso de compartir vigente ve algo (revocación o vencimiento: nada).
    if vinculo is None or vinculo.estado != EstadoVinculo.AUTORIZADO or not ctx.compartir_vigente(r.ahora):
        return False
    posicion = _posicion_en_cadena(ctx, actor.id, r.ahora)
    if posicion is None:
        return False
    principal = posicion == 0

    if accion in (A.VER_TENDENCIA, A.SOLICITAR_APOYO):
        return principal
    if accion == A.VER_MEDICAMENTOS:
        return principal and ctx.vigente(TipoConsentimiento.MEDICAMENTOS, r.ahora)
    if accion == A.VER_ALERTAS:
        return True  # la lista se filtra con VER_ALERTA

    alerta = r.alerta
    if alerta is None:
        return principal and accion == A.VER_TELEFONO
    la_recibio = alerta.posicion_cadena >= posicion
    tiene_asignada = (
        alerta.responsable_tipo == TipoResponsable.FAMILIAR and alerta.responsable_id == actor.id
    )
    match accion:
        case A.VER_ALERTA | A.VER_TELEFONO:
            return la_recibio
        case A.ABRIR_ALERTA:
            return tiene_asignada and alerta.estado == EstadoAlerta.NOTIFICADA
        case A.NO_PUEDO_ATENDER:
            return tiene_asignada and alerta.estado in VENCIBLES
        case A.ATENDER_ALERTA:
            return (
                la_recibio
                and alerta.estado in CON_ACCION_HUMANA
                and not _marco_no_puedo(ctx, alerta, actor.id)
            )
    return False


def _coordinacion(actor: Actor, accion: Accion, r: Recurso) -> bool:
    ctx = r.ctx
    if actor.id != ctx.coordinador_id:
        return False
    if not ctx.vigente(TipoConsentimiento.ESCALAMIENTO_COORDINACION, r.ahora):
        return False
    if accion == A.VER_ALERTAS:
        return True  # la lista se filtra con VER_ALERTA
    alerta = r.alerta
    asignada = (
        alerta is not None
        and alerta.estado == EstadoAlerta.PENDIENTE_SEGUIMIENTO_HUMANO
        and alerta.responsable_tipo == TipoResponsable.COORDINACION
        and alerta.responsable_id == actor.id
    )
    # Teléfono y datos de contacto solo cuando ningún familiar respondió.
    return asignada and accion in (A.VER_ALERTA, A.VER_TELEFONO, A.ATENDER_ALERTA)


def _posicion_en_cadena(ctx: ContextoPersona, familiar_id: str, ahora: datetime) -> int | None:
    for posicion, responsable in enumerate(ctx.cadena(ahora)):
        if responsable.tipo == TipoResponsable.FAMILIAR and responsable.id == familiar_id:
            return posicion
    return None


def _marco_no_puedo(ctx: ContextoPersona, alerta: Alerta, actor_id: str) -> bool:
    return any(
        accion.alerta_id == alerta.id
        and accion.actor_id == actor_id
        and accion.tipo == TipoAccion.NO_PUEDO_ATENDER
        for accion in ctx.acciones
    )

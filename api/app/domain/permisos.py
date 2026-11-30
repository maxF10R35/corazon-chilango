"""Matriz de permisos (docs/03): puede(actor, accion, recurso) -> bool."""

from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum

from ..models import Alerta
from ..models.enums import (
    EstadoAlerta,
    EstadoVinculo,
    NivelAlerta,
    Regla,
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
    ADMINISTRACION = "administracion"  # P18: equipo técnico; entra con contraseña, nunca ve datos de una persona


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
    PROPONER_MEDICAMENTO = "proponer_medicamento"  # P19: el familiar principal con el permiso; ella confirma
    MODIFICAR_CONSENTIMIENTO = "modificar_consentimiento"
    MODIFICAR_PAUSA = "modificar_pausa"
    MARCAR_NO_ERA_ASI = "marcar_no_era_asi"
    RESPONDER_SOLICITUD = "responder_solicitud"
    SOLICITAR_ACCESO = "solicitar_acceso"
    VER_RESUMEN_PERSONA = "ver_resumen_persona"
    ALTA_FAMILIAR = "alta_familiar"
    VER_FICHA = "ver_ficha"
    EDITAR_FICHA = "editar_ficha"
    CONFIRMAR_RASGO = "confirmar_rasgo"
    VER_DOMICILIO = "ver_domicilio"
    REGISTRAR_LLAMADA_911 = "registrar_llamada_911"
    ADELANTAR_RELOJ = "adelantar_reloj"
    REINICIAR_DEMO = "reiniciar_demo"
    VER_BITACORA = "ver_bitacora"
    VER_ENLACES_ACTIVACION = "ver_enlaces_activacion"
    VER_CONTACTOS = "ver_contactos"  # P08: lista de contactos en orden (persona y familiar principal)
    PEDIR_CONTACTO = "pedir_contacto"  # P07: la persona pide a su principal que agregue a alguien (R5)
    BORRAR_HISTORIAL = "borrar_historial"  # P07: la persona borra las señales de sus pláticas
    VER_HORARIO_COORDINACION = "ver_horario_coordinacion"  # P09: su perfil y horario de cobertura
    VER_ADMINISTRACION = "ver_administracion"  # P18: estado, conteos y cifras (solo números)
    CAMBIAR_INTERRUPTOR = "cambiar_interruptor"  # P18: IA para todos, desde la siguiente plática
    CAMBIAR_PIN = "cambiar_pin"  # P21: el familiar principal, si la persona olvidó su PIN (docs/03 caso 22)
    PEDIR_LLAMADA = "pedir_llamada"  # P22: la persona pide a un familiar autorizado que le llame (R1, caso 25)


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
_DEMO = frozenset({A.ADELANTAR_RELOJ, A.REINICIAR_DEMO, A.VER_BITACORA, A.VER_ENLACES_ACTIVACION})
_ADMINISTRACION = frozenset({A.VER_ADMINISTRACION, A.CAMBIAR_INTERRUPTOR})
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
        A.VER_FICHA,
        A.CONFIRMAR_RASGO,
        A.VER_RESUMEN_PERSONA,
        A.PEDIR_CONTACTO,
        A.BORRAR_HISTORIAL,
        A.VER_CONTACTOS,
        A.PEDIR_LLAMADA,
    }
)
_SOLO_PRINCIPAL = frozenset(
    {A.VER_TENDENCIA, A.SOLICITAR_APOYO, A.ALTA_FAMILIAR, A.VER_FICHA, A.EDITAR_FICHA, A.VER_CONTACTOS, A.CAMBIAR_PIN}
)
# P21: el cuidador que registró a la persona, mientras ella no entra a la app, solo agrega familiares y ve la lista.
# Cuando ella entra, decide: si lo autoriza es su principal; si no, no ve nada (revisión de seguridad de P21).
_CUIDADOR_EN_ESPERA = frozenset({A.ALTA_FAMILIAR, A.VER_CONTACTOS})
_SOBRE_UNA_ALERTA = frozenset(
    {A.VER_ALERTA, A.VER_TELEFONO, A.ABRIR_ALERTA, A.NO_PUEDO_ATENDER, A.ATENDER_ALERTA}
)


def puede(actor: Actor, accion: Accion, recurso: Recurso) -> bool:
    if accion in _DEMO:
        return actor.rol == Rol.DEMO
    if accion in _ADMINISTRACION:
        return actor.rol == Rol.ADMINISTRACION
    if actor.rol == Rol.ADMINISTRACION:
        return False  # docs/03: Administración no ve nada de una persona
    if accion == A.VER_HORARIO_COORDINACION:
        return actor.rol == Rol.COORDINACION  # no es sobre una persona: no lleva contexto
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
    if accion == A.ALTA_FAMILIAR:
        return not r.ctx.familiares(r.ahora)  # caso C: solo si no tiene ningún familiar
    return accion in _PERSONA  # revoca accesos, pero nunca cierra alertas


def _familiar(actor: Actor, accion: Accion, r: Recurso) -> bool:
    ctx = r.ctx
    vinculo = ctx.vinculo_de(actor.id)
    if accion == A.SOLICITAR_ACCESO:
        return vinculo is None or vinculo.estado == EstadoVinculo.REVOCADO
    if (
        vinculo is not None
        and vinculo.estado == EstadoVinculo.ACEPTADO
        and ctx.registrada_por == actor.id
        and not ctx.persona_entro
        and accion in _CUIDADOR_EN_ESPERA
    ):
        return True  # P21 (docs/03 caso 21): nada de la persona, solo sus contactos, hasta que ella entra
    # Solo un vínculo autorizado ve algo; un contacto que solo activó su cuenta no ve nada.
    if vinculo is None or vinculo.estado != EstadoVinculo.AUTORIZADO:
        return False
    posicion = _posicion_en_jerarquia(ctx, actor.id, r.ahora)
    if posicion is None:
        return False

    if not ctx.compartir_vigente(r.ahora):
        # Revocado o vencido: nada, salvo una R4 que haya recibido (excepción de crisis, docs/01 §7).
        if accion == A.VER_ALERTAS:
            return any(
                a.regla == Regla.R4 and _sobre_alerta(ctx, actor.id, A.VER_ALERTA, _con(r, a))
                for a in ctx.alertas
            )
        if r.alerta is None or r.alerta.regla != Regla.R4:
            return False
        return accion in _SOBRE_UNA_ALERTA and _sobre_alerta(ctx, actor.id, accion, r)

    if accion == A.VER_ALERTAS:
        return True  # la lista se filtra con VER_ALERTA

    principal = posicion == 0
    if accion in _SOLO_PRINCIPAL:
        return principal
    if accion in (A.VER_MEDICAMENTOS, A.PROPONER_MEDICAMENTO):
        return principal and ctx.vigente(TipoConsentimiento.MEDICAMENTOS, r.ahora)
    if r.alerta is None:
        return principal and accion == A.VER_TELEFONO
    return accion in _SOBRE_UNA_ALERTA and _sobre_alerta(ctx, actor.id, accion, r)


def _sobre_alerta(ctx: ContextoPersona, familiar_id: str, accion: Accion, r: Recurso) -> bool:
    alerta = r.alerta
    cadena = ctx.cadena_para(alerta, r.ahora)
    posicion = next((i for i, x in enumerate(cadena) if x.id == familiar_id), None)
    la_recibio = familiar_id in alerta.notificados_adicionales or (
        posicion is not None and alerta.posicion_cadena >= posicion
    )
    tiene_asignada = (
        alerta.responsable_tipo == TipoResponsable.FAMILIAR and alerta.responsable_id == familiar_id
    )
    match accion:
        case A.VER_ALERTA | A.VER_TELEFONO:
            return la_recibio
        case A.ABRIR_ALERTA:
            return tiene_asignada and alerta.estado == EstadoAlerta.NOTIFICADA
        case A.NO_PUEDO_ATENDER:
            if tiene_asignada:
                return alerta.estado in VENCIBLES  # la pasa a quien sigue
            # #69: quien la recibió sin tenerla asignada (escalamiento, «avísele a…», R4 inminente) también puede
            # decirlo: queda en solo lectura, no cambia al responsable y, si después le toca, se le salta.
            return (
                la_recibio
                and alerta.estado in CON_ACCION_HUMANA
                and not _marco_no_puedo(ctx, alerta, familiar_id)
            )
        case A.ATENDER_ALERTA:
            return (
                la_recibio
                and alerta.estado in CON_ACCION_HUMANA
                and not _marco_no_puedo(ctx, alerta, familiar_id)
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
    # #70: la R4 alta que tuvo primero (su contacto para momentos difíciles) la sigue viendo y atendiendo mientras la
    # tiene la familia, con el teléfono que ya tenía.
    la_tuvo_primero = (
        alerta is not None
        and alerta.estado in CON_ACCION_HUMANA
        and alerta.familiar_objetivo_id == actor.id
    )
    if la_tuvo_primero and not asignada:
        return accion in (A.VER_ALERTA, A.VER_TELEFONO, A.ATENDER_ALERTA)
    if not asignada:
        return False
    inminente = alerta.regla == Regla.R4 and alerta.nivel == NivelAlerta.CUATRO
    match accion:
        # Teléfono y datos de contacto solo cuando ningún familiar respondió (o desde el inicio en inminente).
        case A.VER_ALERTA | A.VER_TELEFONO | A.ATENDER_ALERTA:
            return True
        case A.REGISTRAR_LLAMADA_911:
            return inminente
        case A.VER_DOMICILIO:
            return (
                inminente
                and ctx.persona.domicilio_emergencia is not None
                and ctx.vigente(TipoConsentimiento.DOMICILIO_EMERGENCIA, r.ahora)
            )
    return False


def _con(r: Recurso, alerta: Alerta) -> Recurso:
    return Recurso(ctx=r.ctx, ahora=r.ahora, alerta=alerta)


def _posicion_en_jerarquia(ctx: ContextoPersona, familiar_id: str, ahora: datetime) -> int | None:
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

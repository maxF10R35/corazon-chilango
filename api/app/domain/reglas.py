"""Reglas R1–R5 y "una sola alerta de bienestar abierta por persona" (docs/01 §3).

R1 y R4 llegan como banderas ya detectadas en el turno (frase de aviso, léxico de crisis);
la detección por texto es de la fase 4. Este módulo no ve texto.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime, timedelta

from ..models import Alerta, EventoAlerta, Sesion
from ..models.enums import (
    EstadoAlerta,
    NivelAlerta,
    Regla,
    ReglaAlerta,
    TipoConsentimiento,
    TipoResponsable,
)
from .clasificacion import senales_por_dia
from .config_reglas import ConfigReglas
from .contexto import ContextoPersona
from .estados import SISTEMA, VENCIBLES, EventoTransicion, nuevo_evento, transicionar


@dataclass(frozen=True)
class Disparo:
    regla: Regla
    nivel: NivelAlerta | None  # R5 no tiene nivel de bienestar
    sesion: Sesion | None = None
    familiar_objetivo_id: str | None = None  # R1: familiar nombrado
    nombre_solicitado: str | None = None  # R5: nombre o apodo que la persona confirmó


@dataclass
class ResultadoDisparo:
    alerta: Alerta
    eventos: list[EventoAlerta]
    nueva: bool


def nivel_de(regla: Regla, config: ConfigReglas) -> NivelAlerta:
    return config.nivel_por_regla[regla]


def cumple_r2(sesiones: Iterable[Sesion], config: ConfigReglas) -> bool:
    """3 de los últimos 5 días con plática con señal del día tristeza/soledad (media o alta)."""
    # Lo que la persona marcó "No era así" no cuenta (decisión del asesor en P05).
    con_consentimiento = [s for s in sesiones if s.consentimiento_aplicado and not s.corregida_por_persona]
    ultimos = list(senales_por_dia(con_consentimiento).values())[-config.r2_ventana_dias :]
    coincidencias = sum(
        1
        for etiqueta, confianza in ultimos
        if etiqueta in config.r2_etiquetas and confianza in config.confianza_que_cuenta
    )
    return coincidencias >= config.r2_minimo


def evaluar_reglas(
    ctx: ContextoPersona,
    ahora: datetime,
    config: ConfigReglas,
    *,
    solicitud_aviso: bool = False,
    familiar_nombrado: str | None = None,
    frase_crisis: bool = False,
    crisis_inminente: bool = False,
    sesion_nueva: Sesion | None = None,
) -> list[Disparo]:
    """Reglas que se cumplen en un turno o al cerrar una plática, del nivel más alto al más bajo.

    R4 se avisa con el consentimiento `aviso_en_crisis` (excepción de crisis, docs/01 §1), aunque
    `compartir_familiar` esté vencido o revocado. R1 y R2 necesitan `compartir_familiar`."""
    disparos = []
    if (frase_crisis or crisis_inminente) and ctx.vigente(TipoConsentimiento.AVISO_EN_CRISIS, ahora):
        nivel = config.r4_nivel_inminente if crisis_inminente else config.r4_nivel_alta
        disparos.append(Disparo(Regla.R4, nivel, sesion_nueva))
    if ctx.compartir_vigente(ahora):
        if solicitud_aviso:
            disparos.append(
                Disparo(Regla.R1, nivel_de(Regla.R1, config), sesion_nueva, familiar_nombrado)
            )
        if sesion_nueva is not None and cumple_r2([*ctx.sesiones, sesion_nueva], config):
            disparos.append(Disparo(Regla.R2, nivel_de(Regla.R2, config), sesion_nueva))
    return sorted(disparos, key=lambda d: d.nivel, reverse=True)


def evaluar_r3(ctx: ContextoPersona, ahora: datetime, config: ConfigReglas) -> Disparo | None:
    """3 días sin plática, con permiso vigente, sin pausa, sin alerta abierta y sin aviso previo
    desde la última plática."""
    if not ctx.compartir_vigente(ahora):
        return None
    if ctx.persona.pausa_hasta is not None and ctx.persona.pausa_hasta > ahora:
        return None
    if ctx.alerta_abierta is not None:
        return None
    referencia = _ultima_actividad(ctx)
    if referencia is None or ahora - referencia < timedelta(days=config.r3_dias_sin_sesion):
        return None
    if any(a.regla == Regla.R3 and a.creada_en >= referencia for a in ctx.alertas):
        return None
    return Disparo(Regla.R3, nivel_de(Regla.R3, config))


def _ultima_actividad(ctx: ContextoPersona) -> datetime | None:
    # Si la persona borró su historial, R3 cuenta desde el borrado (si no, tomaría la fecha del permiso).
    referencias = [s.inicio for s in ctx.sesiones]
    if ctx.historial_borrado_en is not None:
        referencias.append(ctx.historial_borrado_en)
    if referencias:
        return max(referencias)
    compartir = ctx.consentimiento(TipoConsentimiento.COMPARTIR_FAMILIAR)
    return compartir.otorgado_en if compartir else None


def aplicar_disparo(
    ctx: ContextoPersona, disparo: Disparo, ahora: datetime, config: ConfigReglas
) -> ResultadoDisparo | None:
    """Crea la alerta y la notifica a su primera persona; si ya hay una de bienestar abierta, la sube
    de nivel (si el nuevo es mayor) o solo agrega evidencia. R5 siempre crea su propia alerta.

    Devuelve None cuando no hay a quién avisar: sin familiares autorizados solo los niveles 3 y 4
    van a Coordinación (y solo con consentimiento de escalamiento); en los demás casos la
    conversación sigue con mensajes de apoyo, sin alerta."""
    if disparo.regla == Regla.R5:
        return _crear_alerta(ctx, disparo, ahora, config)
    abierta = ctx.alerta_abierta
    if abierta is None:
        return _crear_alerta(ctx, disparo, ahora, config)

    motivo = f"Regla {disparo.regla}"
    if disparo.nivel > abierta.nivel:
        eventos = transicionar(
            abierta, EventoTransicion.SUBIR_NIVEL, SISTEMA, ahora, nivel=disparo.nivel, motivo=motivo
        )
    else:
        eventos = [
            nuevo_evento(abierta, abierta.estado, abierta.estado, SISTEMA, ahora, f"Evidencia: {motivo}")
        ]
    if disparo.nivel == config.r4_nivel_inminente and abierta.estado in VENCIBLES:
        eventos += transicionar(
            abierta,
            EventoTransicion.ESCALAR_A_COORDINACION,
            SISTEMA,
            ahora,
            cadena=ctx.cadena_para(abierta, ahora),
            motivo=AVISO_SIMULTANEO,
        )
    elif disparo.nivel == config.r4_nivel_inminente:
        eventos += _avisar_a_toda_la_familia(ctx, abierta, ahora)
    if disparo.regla == Regla.R1 and disparo.familiar_objetivo_id:
        eventos += _notificar_tambien(ctx, abierta, disparo.familiar_objetivo_id, ahora)
    _marcar_evidencia(disparo, abierta)
    return ResultadoDisparo(abierta, eventos, nueva=False)


SIN_FAMILIARES = "Sin familiares registrados: directo a Coordinación"
CONTACTO_DIFICIL_COORDINACION = "Contacto para momentos difíciles: Coordinación"
AVISO_SIMULTANEO = "R4 inminente: aviso simultáneo a la familia y a Coordinación"


def _primera_persona(ctx: ContextoPersona, disparo: Disparo, ahora: datetime) -> str | None:
    """Quién recibe primero cuando no es el orden 1 (docs/01 §4)."""
    if disparo.regla == Regla.R1:
        return disparo.familiar_objetivo_id
    if disparo.regla == Regla.R4 and disparo.nivel == NivelAlerta.TRES:
        contacto = ctx.contacto_dificil(ahora)
        return contacto.id if contacto else None
    return None


def _crear_alerta(
    ctx: ContextoPersona, disparo: Disparo, ahora: datetime, config: ConfigReglas
) -> ResultadoDisparo | None:
    cadena = ctx.cadena(ahora)
    hay_familiares = any(r.tipo == TipoResponsable.FAMILIAR for r in cadena)
    if disparo.regla == Regla.R5 and not hay_familiares:
        return None  # R5 se pide a un familiar; sin familiares el alta es por voz (docs/09 caso C)
    # Decisión del equipo (19/11): sin familiares, desde el nivel 3 va a Coordinación.
    if disparo.regla != Regla.R5 and not hay_familiares and (disparo.nivel < NivelAlerta.TRES or not cadena):
        return None

    alerta = Alerta(
        persona_id=ctx.persona_id,
        regla=disparo.regla,
        nivel=disparo.nivel,
        familiar_objetivo_id=_primera_persona(ctx, disparo, ahora),
        estado=EstadoAlerta.NUEVA,
        posicion_cadena=0,
        inicio_responsable=ahora,
        creada_en=ahora,
    )
    if alerta.familiar_objetivo_id not in {r.id for r in cadena}:
        alerta.familiar_objetivo_id = None  # nombrado fuera de la jerarquía: empieza en el orden 1
    cadena_alerta = ctx.cadena_para(alerta, ahora)
    primera = cadena_alerta[0]
    if disparo.regla == Regla.R5:
        alerta.familiar_objetivo_id = primera.id  # a quién se le pide agregar el contacto
    directo_a_coordinacion = primera.tipo == TipoResponsable.COORDINACION
    if directo_a_coordinacion:
        alerta.posicion_cadena = -1  # Coordinación queda como posición 0 al pasarla
    else:
        alerta.responsable_tipo, alerta.responsable_id = primera.tipo, primera.id

    motivo = f"Regla {disparo.regla}"
    if disparo.nombre_solicitado:
        # Excepción aprobada (docs/02): solo el nombre que la persona confirmó, para que lo agreguen.
        motivo += f": pidió agregar a {disparo.nombre_solicitado}"
    eventos = [nuevo_evento(alerta, None, EstadoAlerta.NUEVA, SISTEMA, ahora, motivo)]
    eventos += transicionar(alerta, EventoTransicion.NOTIFICAR, SISTEMA, ahora)
    if directo_a_coordinacion:
        texto = SIN_FAMILIARES if not hay_familiares else CONTACTO_DIFICIL_COORDINACION
        eventos += transicionar(
            alerta, EventoTransicion.VENCER, SISTEMA, ahora, cadena=cadena_alerta, motivo=texto
        )
    elif disparo.nivel == config.r4_nivel_inminente:
        eventos += transicionar(
            alerta,
            EventoTransicion.ESCALAR_A_COORDINACION,
            SISTEMA,
            ahora,
            cadena=cadena_alerta,
            motivo=AVISO_SIMULTANEO,
        )
    ctx.alertas.append(alerta)
    _marcar_evidencia(disparo, alerta)
    return ResultadoDisparo(alerta, eventos, nueva=True)


def _notificar_tambien(
    ctx: ContextoPersona, alerta: Alerta, familiar_id: str, ahora: datetime
) -> list[EventoAlerta]:
    """Decisión del equipo (19/11): si la persona nombra a un familiar y ya hay una alerta abierta,
    ese familiar también la recibe, sin cambiar responsable ni plazo."""
    cadena = ctx.cadena_para(alerta, ahora)
    posicion = next((i for i, r in enumerate(cadena) if r.id == familiar_id), None)
    if posicion is None or posicion <= alerta.posicion_cadena:
        return []  # no está en la jerarquía o ya la recibió
    if familiar_id in alerta.notificados_adicionales:
        return []
    alerta.notificados_adicionales = [*alerta.notificados_adicionales, familiar_id]
    texto = f"Se avisó también a {familiar_id} (la persona lo pidió)"
    return [nuevo_evento(alerta, alerta.estado, alerta.estado, SISTEMA, ahora, texto)]


def _avisar_a_toda_la_familia(ctx: ContextoPersona, alerta: Alerta, ahora: datetime) -> list[EventoAlerta]:
    """R4 inminente sobre una alerta que ya tiene Coordinación (p. ej. tras «Solicitar apoyo humano», que solo se la
    pasó a Coordinación): toda la familia queda avisada, como en cualquier inminente (docs/01 §3)."""
    familiares = sum(1 for r in ctx.cadena_para(alerta, ahora) if r.tipo == TipoResponsable.FAMILIAR)
    if alerta.posicion_cadena >= familiares - 1:
        return []
    alerta.posicion_cadena = familiares - 1
    return [nuevo_evento(alerta, alerta.estado, alerta.estado, SISTEMA, ahora, AVISO_SIMULTANEO)]


def _marcar_evidencia(disparo: Disparo, alerta: Alerta) -> None:
    """La sesión guarda la primera regla a la que aportó (R3 no tiene sesión)."""
    sesion = disparo.sesion
    if sesion is not None and sesion.regla_alerta in (None, ReglaAlerta.NINGUNA):
        sesion.regla_alerta = ReglaAlerta(disparo.regla.value)
        sesion.alerta_id = alerta.id

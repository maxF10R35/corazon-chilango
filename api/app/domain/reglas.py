"""Reglas R1–R4 y "una sola alerta abierta por persona" (docs/01 §3).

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
from .estados import SISTEMA, EventoTransicion, nuevo_evento, transicionar


@dataclass(frozen=True)
class Disparo:
    regla: Regla
    nivel: NivelAlerta
    sesion: Sesion | None = None


@dataclass
class ResultadoDisparo:
    alerta: Alerta
    eventos: list[EventoAlerta]
    nueva: bool


def nivel_de(regla: Regla, config: ConfigReglas) -> NivelAlerta:
    return config.nivel_por_regla[regla]


def cumple_r2(sesiones: Iterable[Sesion], config: ConfigReglas) -> bool:
    """3 de los últimos 5 días con plática con señal del día tristeza/soledad (media o alta)."""
    con_consentimiento = [s for s in sesiones if s.consentimiento_aplicado]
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
    frase_crisis: bool = False,
    sesion_nueva: Sesion | None = None,
) -> list[Disparo]:
    """Reglas que se cumplen en un turno o al cerrar una plática, del nivel más alto al más bajo."""
    if not ctx.compartir_vigente(ahora):
        return []  # sin consentimiento no se crea ninguna alerta, tampoco R4
    disparos = []
    if frase_crisis:
        disparos.append(Disparo(Regla.R4, nivel_de(Regla.R4, config), sesion_nueva))
    if solicitud_aviso:
        disparos.append(Disparo(Regla.R1, nivel_de(Regla.R1, config), sesion_nueva))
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
    if ctx.sesiones:
        return max(s.inicio for s in ctx.sesiones)
    compartir = ctx.consentimiento(TipoConsentimiento.COMPARTIR_FAMILIAR)
    return compartir.otorgado_en if compartir else None


def aplicar_disparo(
    ctx: ContextoPersona, disparo: Disparo, ahora: datetime, config: ConfigReglas
) -> ResultadoDisparo | None:
    """Crea la alerta y la notifica a la persona 1; si ya hay una abierta, la sube de nivel
    (si el nuevo es mayor) o solo agrega evidencia.

    Devuelve None cuando no hay a quién avisar: sin familiares autorizados solo los niveles 3 y 4
    van a Coordinación (y solo con consentimiento de escalamiento); en los demás casos la
    conversación sigue con mensajes de apoyo, sin alerta."""
    abierta = ctx.alerta_abierta
    if abierta is None:
        return _crear_alerta(ctx, disparo, ahora)

    motivo = f"Regla {disparo.regla}"
    if disparo.nivel > abierta.nivel:
        eventos = transicionar(
            abierta, EventoTransicion.SUBIR_NIVEL, SISTEMA, ahora, nivel=disparo.nivel, motivo=motivo
        )
    else:
        eventos = [
            nuevo_evento(abierta, abierta.estado, abierta.estado, SISTEMA, ahora, f"Evidencia: {motivo}")
        ]
    _marcar_evidencia(disparo, abierta)
    return ResultadoDisparo(abierta, eventos, nueva=False)


SIN_FAMILIARES = "Sin familiares registrados: directo a Coordinación"


def _crear_alerta(
    ctx: ContextoPersona, disparo: Disparo, ahora: datetime
) -> ResultadoDisparo | None:
    cadena = ctx.cadena(ahora)
    hay_familiares = any(r.tipo == TipoResponsable.FAMILIAR for r in cadena)
    # Decisión del equipo (19/11): sin familiares, desde el nivel 3 va a Coordinación.
    if not hay_familiares and (disparo.nivel < NivelAlerta.TRES or not cadena):
        return None

    primero = cadena[0] if hay_familiares else None
    alerta = Alerta(
        persona_id=ctx.persona_id,
        regla=disparo.regla,
        nivel=disparo.nivel,
        estado=EstadoAlerta.NUEVA,
        responsable_tipo=primero.tipo if primero else None,
        responsable_id=primero.id if primero else None,
        posicion_cadena=0 if primero else -1,  # sin familiares, Coordinación es la posición 0
        inicio_responsable=ahora,
        creada_en=ahora,
    )
    eventos = [nuevo_evento(alerta, None, EstadoAlerta.NUEVA, SISTEMA, ahora, f"Regla {disparo.regla}")]
    eventos += transicionar(alerta, EventoTransicion.NOTIFICAR, SISTEMA, ahora)
    if not hay_familiares:
        # Mismas flechas que "sin contacto alterno": Notificada → Sin respuesta → Pendiente.
        eventos += transicionar(
            alerta, EventoTransicion.VENCER, SISTEMA, ahora, cadena=cadena, motivo=SIN_FAMILIARES
        )
    ctx.alertas.append(alerta)
    _marcar_evidencia(disparo, alerta)
    return ResultadoDisparo(alerta, eventos, nueva=True)


def _marcar_evidencia(disparo: Disparo, alerta: Alerta) -> None:
    """La sesión guarda la primera regla a la que aportó (R3 no tiene sesión)."""
    sesion = disparo.sesion
    if sesion is not None and sesion.regla_alerta in (None, ReglaAlerta.NINGUNA):
        sesion.regla_alerta = ReglaAlerta(disparo.regla.value)
        sesion.alerta_id = alerta.id

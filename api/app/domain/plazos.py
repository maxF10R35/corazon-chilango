"""Tolerancias, vencimientos y revisión del reloj (docs/01 §6)."""

from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from ..models import Alerta, EventoAlerta
from ..models.enums import NivelAlerta, Regla
from .config_reglas import ConfigReglas
from .contexto import ContextoPersona
from .estados import SISTEMA, VENCIBLES, EventoTransicion, pasa_a_la_familia, transicionar
from .reglas import aplicar_disparo, evaluar_r3


def _con_reduccion(base: float, posicion: int, config: ConfigReglas) -> timedelta:
    """max(base − posición × 1 h, min(base, 30 min)): el mínimo nunca alarga un plazo más corto (nivel 4)."""
    minimo = min(base, config.tolerancia_minima_horas)
    return timedelta(hours=max(base - posicion * config.reduccion_por_salto_horas, minimo))


def tolerancia(nivel: NivelAlerta, posicion: int, config: ConfigReglas) -> timedelta:
    """Tolerancia de una alerta de bienestar; posición 0 = la primera persona."""
    return _con_reduccion(config.tolerancia_horas[NivelAlerta(nivel)], posicion, config)


def tolerancia_de(alerta: Alerta, config: ConfigReglas) -> timedelta:
    """R5 no tiene nivel de bienestar: usa su propia tolerancia (72 h) con la misma reducción."""
    posicion = max(alerta.posicion_cadena, 0)
    if alerta.regla == Regla.R5:
        return _con_reduccion(config.r5_tolerancia_horas, posicion, config)
    return tolerancia(alerta.nivel, posicion, config)


def vence_en(alerta: Alerta, config: ConfigReglas) -> datetime:
    return alerta.inicio_responsable + tolerancia_de(alerta, config)


def esta_vencida(alerta: Alerta, ahora: datetime, config: ConfigReglas) -> bool:
    return ahora >= vence_en(alerta, config)


@dataclass
class ResultadoRevision:
    eventos: list[EventoAlerta] = field(default_factory=list)
    alertas_nuevas: list[Alerta] = field(default_factory=list)
    # Los mismos eventos agrupados por su alerta, para guardarlos ligados (las R3 nuevas aún no tienen id).
    por_alerta: list[tuple[Alerta, list[EventoAlerta]]] = field(default_factory=list)


def revisar_reloj(
    contextos: Iterable[ContextoPersona], ahora: datetime, config: ConfigReglas
) -> ResultadoRevision:
    """Aplica los vencimientos pendientes (cada uno a la hora en que ocurrió, en orden) y evalúa R3.
    Es idempotente: llamarla otra vez con la misma hora no cambia nada."""
    resultado = ResultadoRevision()
    for ctx in contextos:
        for alerta in list(ctx.alertas):
            cadena = ctx.cadena_para(alerta, ahora)
            de_esta_alerta: list[EventoAlerta] = []
            # #70: una R4 alta que fue directo a Coordinación también vence y pasa a la familia.
            while (alerta.estado in VENCIBLES or pasa_a_la_familia(alerta, cadena)) and esta_vencida(alerta, ahora, config):
                momento = vence_en(alerta, config)
                de_esta_alerta += transicionar(
                    alerta, EventoTransicion.VENCER, SISTEMA, momento, cadena=cadena, saltar=ctx.no_pueden(alerta)
                )
            if de_esta_alerta:
                resultado.eventos += de_esta_alerta
                resultado.por_alerta.append((alerta, de_esta_alerta))

        disparo = evaluar_r3(ctx, ahora, config)
        if disparo is not None:
            aplicado = aplicar_disparo(ctx, disparo, ahora, config)
            if aplicado is None:
                continue  # sin familiares, R3 (nivel 1) no crea alerta
            resultado.eventos += aplicado.eventos
            resultado.por_alerta.append((aplicado.alerta, aplicado.eventos))
            if aplicado.nueva:
                resultado.alertas_nuevas.append(aplicado.alerta)
    return resultado

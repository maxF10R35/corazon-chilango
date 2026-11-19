"""Tolerancias, vencimientos y revisión del reloj (docs/01 §6)."""

from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from ..models import Alerta, EventoAlerta
from ..models.enums import NivelAlerta
from .config_reglas import ConfigReglas
from .contexto import ContextoPersona
from .estados import SISTEMA, VENCIBLES, EventoTransicion, transicionar
from .reglas import aplicar_disparo, evaluar_r3


def tolerancia(nivel: NivelAlerta, posicion: int, config: ConfigReglas) -> timedelta:
    """max(base(nivel) − posición × 1 h, 30 min); posición 0 = la primera persona."""
    base = config.tolerancia_horas[NivelAlerta(nivel)]
    horas = max(base - posicion * config.reduccion_por_salto_horas, config.tolerancia_minima_horas)
    return timedelta(hours=horas)


def vence_en(alerta: Alerta, config: ConfigReglas) -> datetime:
    return alerta.inicio_responsable + tolerancia(alerta.nivel, alerta.posicion_cadena, config)


def esta_vencida(alerta: Alerta, ahora: datetime, config: ConfigReglas) -> bool:
    return ahora >= vence_en(alerta, config)


@dataclass
class ResultadoRevision:
    eventos: list[EventoAlerta] = field(default_factory=list)
    alertas_nuevas: list[Alerta] = field(default_factory=list)


def revisar_reloj(
    contextos: Iterable[ContextoPersona], ahora: datetime, config: ConfigReglas
) -> ResultadoRevision:
    """Aplica los vencimientos pendientes (cada uno a la hora en que ocurrió, en orden) y evalúa R3.
    Es idempotente: llamarla otra vez con la misma hora no cambia nada."""
    resultado = ResultadoRevision()
    for ctx in contextos:
        cadena = ctx.cadena(ahora)
        for alerta in list(ctx.alertas):
            while alerta.estado in VENCIBLES and esta_vencida(alerta, ahora, config):
                momento = vence_en(alerta, config)
                resultado.eventos += transicionar(
                    alerta, EventoTransicion.VENCER, SISTEMA, momento, cadena=cadena
                )

        disparo = evaluar_r3(ctx, ahora, config)
        if disparo is not None:
            aplicado = aplicar_disparo(ctx, disparo, ahora, config)
            if aplicado is None:
                continue  # sin familiares, R3 (nivel 1) no crea alerta
            resultado.eventos += aplicado.eventos
            if aplicado.nueva:
                resultado.alertas_nuevas.append(aplicado.alerta)
    return resultado

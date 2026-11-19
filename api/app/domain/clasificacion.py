"""Etiqueta de una sesión y señal del día por moda (docs/01 §2).

- Solo cuentan confianza media o alta.
- Empate de etiquetas → la más reciente entre las empatadas.
- Confianza = moda de las confianzas de la etiqueta ganadora; empate → la menor.
"""

from collections import Counter
from collections.abc import Iterable, Sequence
from datetime import date, datetime

from ..models import Sesion
from ..models.enums import Confianza, Etiqueta
from .clock import en_cdmx

CUENTAN = frozenset({Confianza.MEDIA, Confianza.ALTA})
_RANGO = {Confianza.BAJA: 0, Confianza.MEDIA: 1, Confianza.ALTA: 2}
INCONCLUSA = (Etiqueta.INCONCLUSO, Confianza.BAJA)

Senal = tuple[Etiqueta, Confianza]


def _moda(cronologicas: Sequence[Senal]) -> Senal | None:
    """`cronologicas` en orden de tiempo y solo con las que cuentan."""
    if not cronologicas:
        return None
    conteo = Counter(etiqueta for etiqueta, _ in cronologicas)
    maximo = max(conteo.values())
    empatadas = {etiqueta for etiqueta, veces in conteo.items() if veces == maximo}
    etiqueta = next(e for e, _ in reversed(cronologicas) if e in empatadas)

    confianzas = Counter(c for e, c in cronologicas if e == etiqueta)
    mas_frecuente = max(confianzas.values())
    confianza = min(
        (c for c, veces in confianzas.items() if veces == mas_frecuente), key=_RANGO.__getitem__
    )
    return etiqueta, confianza


def etiqueta_de_sesion(turnos: Sequence[Senal]) -> Senal:
    """Turnos en orden. Si ninguno cuenta: la etiqueta del último con confianza baja."""
    moda = _moda([t for t in turnos if t[1] in CUENTAN])
    if moda is not None:
        return moda
    return (turnos[-1][0], Confianza.BAJA) if turnos else INCONCLUSA


def senal_del_dia(sesiones: Iterable[Sesion]) -> Senal:
    ordenadas = sorted(sesiones, key=lambda s: s.inicio)
    moda = _moda([(s.etiqueta, s.confianza) for s in ordenadas if s.confianza in CUENTAN])
    return moda or INCONCLUSA


def dia_local(fecha: datetime) -> date:
    """Día calendario en la Ciudad de México."""
    return en_cdmx(fecha).date()


def senales_por_dia(sesiones: Iterable[Sesion]) -> dict[date, Senal]:
    """Solo días con plática, en orden cronológico."""
    por_dia: dict[date, list[Sesion]] = {}
    for sesion in sesiones:
        por_dia.setdefault(dia_local(sesion.inicio), []).append(sesion)
    return {dia: senal_del_dia(por_dia[dia]) for dia in sorted(por_dia)}

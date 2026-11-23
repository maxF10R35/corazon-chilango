"""Horario de cobertura de Coordinación (docs/06 §A; decisión del equipo en P09).

Formato de `Coordinador.horario_cobertura`: tramos separados por ";", cada uno con días y horas,
p. ej. "lun-vie 09:00-18:00; sáb 10:00-15:00". Un día que no aparece no tiene servicio.
Fuera de horario solo se informa: los plazos de las alertas no se pausan.
"""

import re
import unicodedata
from dataclasses import dataclass
from datetime import datetime, time, timedelta

from .clock import en_cdmx

# Días con número ISO (lunes = 1, domingo = 7), sin acentos.
DIAS = {"lun": 1, "mar": 2, "mie": 3, "jue": 4, "vie": 5, "sab": 6, "dom": 7}
_TRAMO = re.compile(r"^([a-z]{3})(?:-([a-z]{3}))? (\d{2}):(\d{2})-(\d{2}):(\d{2})$")


class HorarioInvalido(ValueError):
    pass


@dataclass(frozen=True)
class Tramo:
    desde: time
    hasta: time  # sin incluir: a las 18:00 ya no hay servicio


Horario = dict[int, Tramo]


def _sin_acentos(texto: str) -> str:
    texto = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in texto if unicodedata.category(c) != "Mn")


def _dia(nombre: str, texto: str) -> int:
    if nombre not in DIAS:
        raise HorarioInvalido(f"Día desconocido en el horario: {texto!r}")
    return DIAS[nombre]


def leer_horario(texto: str) -> Horario:
    horario: Horario = {}
    for parte in _sin_acentos(texto).split(";"):
        coincidencia = _TRAMO.match(parte.strip())
        if coincidencia is None:
            raise HorarioInvalido(f"Tramo de horario mal escrito: {parte.strip()!r}")
        primero, ultimo, h1, m1, h2, m2 = coincidencia.groups()
        desde_dia = _dia(primero, texto)
        hasta_dia = _dia(ultimo, texto) if ultimo else desde_dia
        if hasta_dia < desde_dia:
            raise HorarioInvalido(f"Los días van al revés: {parte.strip()!r}")
        try:
            tramo = Tramo(time(int(h1), int(m1)), time(int(h2), int(m2)))
        except ValueError as error:
            raise HorarioInvalido(f"Hora imposible: {parte.strip()!r}") from error
        if tramo.hasta <= tramo.desde:
            raise HorarioInvalido(f"La hora de cierre debe ser después de la de apertura: {parte.strip()!r}")
        for dia in range(desde_dia, hasta_dia + 1):
            if dia in horario:
                raise HorarioInvalido(f"Un día aparece dos veces: {parte.strip()!r}")
            horario[dia] = tramo
    return horario


def en_horario(horario: Horario, ahora: datetime) -> bool:
    local = en_cdmx(ahora)
    tramo = horario.get(local.isoweekday())
    return tramo is not None and tramo.desde <= local.time().replace(tzinfo=None) < tramo.hasta


def proxima_apertura(horario: Horario, ahora: datetime) -> datetime | None:
    """Cuándo vuelve a haber servicio; None si ya hay servicio o si ningún día lo tiene."""
    if en_horario(horario, ahora) or not horario:
        return None
    local = en_cdmx(ahora)
    for dias in range(8):
        fecha = (local + timedelta(days=dias)).date()
        tramo = horario.get(fecha.isoweekday())
        if tramo is None:
            continue
        apertura = datetime.combine(fecha, tramo.desde, tzinfo=local.tzinfo)
        if apertura > local:
            return apertura
    return None

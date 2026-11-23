"""Horario de cobertura de Coordinación (decisión del equipo en P09): lunes a viernes 9:00–18:00, sábado
10:00–15:00 y domingo sin servicio. Fuera de horario solo se informa: los plazos no se pausan."""

from datetime import datetime, time, timedelta, timezone

import pytest

from app.archivos_semilla import leer_json_semilla
from app.domain.clock import ZONA_CDMX
from app.domain.horario import HorarioInvalido, Tramo, en_horario, leer_horario, proxima_apertura

EQUIPO = "lun-vie 09:00-18:00; sáb 10:00-15:00"


def cdmx(dia: int, hora: int, minuto: int = 0) -> datetime:
    """Noviembre de 2026: el 23 es lunes y el 29 domingo."""
    return datetime(2026, 11, dia, hora, minuto, tzinfo=ZONA_CDMX)


@pytest.fixture
def horario():
    return leer_horario(EQUIPO)


def test_lee_el_horario_del_equipo_dia_por_dia(horario):
    entre_semana = Tramo(time(9), time(18))
    assert horario == {1: entre_semana, 2: entre_semana, 3: entre_semana, 4: entre_semana, 5: entre_semana, 6: Tramo(time(10), time(15))}
    assert 7 not in horario  # domingo sin servicio


def test_la_semilla_trae_el_horario_del_equipo():
    (coordinador,) = leer_json_semilla("seed.json")["coordinacion"]
    assert leer_horario(coordinador["horario_cobertura"]) == leer_horario(EQUIPO)


def test_acepta_dias_sin_acento_y_un_solo_dia():
    assert leer_horario("sab 10:00-15:00") == {6: Tramo(time(10), time(15))}
    assert leer_horario("mie 08:30-12:00") == {3: Tramo(time(8, 30), time(12))}


@pytest.mark.parametrize(
    "texto",
    ["", "lun-vie", "lun-vie 18:00-09:00", "xyz 09:00-18:00", "vie-lun 09:00-18:00", "lun 09:00-18:00; lun 10:00-11:00", "lun 9-18"],
)
def test_un_horario_mal_escrito_es_un_error(texto):
    with pytest.raises(HorarioInvalido):
        leer_horario(texto)


@pytest.mark.parametrize(
    ("ahora", "dentro"),
    [
        (cdmx(23, 9), True),  # lunes, abre
        (cdmx(23, 8, 59), False),
        (cdmx(23, 17, 59), True),
        (cdmx(23, 18), False),  # cierra a las 18:00
        (cdmx(23, 20), False),  # Escenario 2: la alerta llega a Coordinación el lunes a las 20:00
        (cdmx(27, 12), True),  # viernes
        (cdmx(28, 10), True),  # sábado
        (cdmx(28, 9, 30), False),
        (cdmx(28, 15), False),
        (cdmx(29, 12), False),  # domingo
    ],
)
def test_dentro_o_fuera_de_horario(horario, ahora, dentro):
    assert en_horario(horario, ahora) is dentro


def test_una_fecha_en_otra_zona_se_lee_en_hora_de_cdmx(horario):
    lunes_20_en_utc = datetime(2026, 11, 24, 2, 0, tzinfo=timezone.utc)
    assert not en_horario(horario, lunes_20_en_utc)
    assert en_horario(horario, lunes_20_en_utc - timedelta(hours=3))  # lunes 17:00 en CDMX


@pytest.mark.parametrize(
    ("ahora", "abre"),
    [
        (cdmx(23, 20), cdmx(24, 9)),  # lunes en la noche → martes 9:00
        (cdmx(24, 7), cdmx(24, 9)),  # martes temprano → ese mismo día
        (cdmx(27, 19), cdmx(28, 10)),  # viernes en la noche → sábado 10:00
        (cdmx(28, 15), cdmx(30, 9)),  # sábado al cerrar → lunes (el domingo no hay servicio)
        (cdmx(29, 12), cdmx(30, 9)),  # domingo → lunes
    ],
)
def test_proxima_apertura_fuera_de_horario(horario, ahora, abre):
    assert proxima_apertura(horario, ahora) == abre


def test_dentro_de_horario_no_hay_proxima_apertura(horario):
    assert proxima_apertura(horario, cdmx(23, 9)) is None


def test_sin_ningun_dia_de_servicio_nunca_abre():
    assert proxima_apertura({}, cdmx(23, 9)) is None
    assert not en_horario({}, cdmx(23, 9))

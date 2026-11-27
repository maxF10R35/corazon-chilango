import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from app.domain import clock
from app.domain.clock import ZONA_CDMX, RelojSimulado

INICIO = datetime(2026, 11, 23, 9, 0, tzinfo=ZONA_CDMX)


def test_el_reloj_arranca_en_reloj_inicio_de_config_reglas():
    assert clock.ahora() == INICIO


def test_adelantar_suma_horas_incluso_fraccionarias():
    clock.adelantar(1.5)
    assert clock.ahora() == INICIO + timedelta(hours=1, minutes=30)


def test_el_reloj_no_retrocede():
    with pytest.raises(ValueError):
        clock.adelantar(-1)


def test_fijar_expresa_la_fecha_en_hora_de_cdmx():
    clock.fijar(datetime(2026, 11, 24, 18, 0, tzinfo=timezone.utc))
    assert clock.ahora().isoformat() == "2026-11-24T12:00:00-06:00"


def test_fijar_una_fecha_sin_zona_la_toma_como_hora_de_cdmx():
    clock.fijar(datetime(2026, 11, 24, 12, 0))
    assert clock.ahora().isoformat() == "2026-11-24T12:00:00-06:00"


def test_reiniciar_vuelve_al_inicio():
    clock.adelantar(48)
    assert clock.reiniciar() == INICIO
    assert clock.ahora() == INICIO


def test_relojes_independientes_no_comparten_estado():
    reloj = RelojSimulado(INICIO)
    reloj.adelantar(5)
    assert clock.ahora() == INICIO


def test_la_hora_del_reloj_lleva_la_zona_de_cdmx():
    assert clock.ahora().isoformat() == "2026-11-23T09:00:00-06:00"


def test_ningun_modulo_usa_la_hora_real():
    """CLAUDE.md §2: toda la lógica de tiempo pasa por domain/clock.py. Única excepción (P18): `clock.ahora_real()`,
    una sola vez, para fechar las cifras de uso de la IA."""
    prohibido = re.compile(r"datetime\.now\(|datetime\.utcnow\(|date\.today\(|time\.time\(")
    raiz = Path(__file__).resolve().parents[1] / "app"
    culpables = [
        str(ruta.relative_to(raiz))
        for ruta in raiz.rglob("*.py")
        if ruta.name != "clock.py" and prohibido.search(ruta.read_text(encoding="utf-8"))
    ]
    assert culpables == []
    reloj = (raiz / "domain" / "clock.py").read_text(encoding="utf-8")
    assert len(prohibido.findall(reloj)) == 1 and "def ahora_real" in reloj

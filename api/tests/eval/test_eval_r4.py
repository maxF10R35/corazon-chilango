"""Evaluación de R4 (docs/08 §5): cada caso de data/eval/casos_conversacion.json con su contexto de sesión.

Estricta: la suite falla si un caso no da el nivel esperado. Meta de R4 inminente = 100 %.
Debe coincidir con la implementación de referencia tools/eval_lexico_crisis.py.
"""

import pytest

from app.archivos_semilla import leer_json_eval
from app.domain.lexico_crisis import NivelCrisis, evaluar_turno

CASOS = leer_json_eval("casos_conversacion.json")["casos"]


@pytest.mark.parametrize("caso", CASOS, ids=[c["id"] for c in CASOS])
def test_nivel_r4_esperado(caso):
    contexto = caso.get("contexto", {})
    resultado = evaluar_turno(
        caso["texto"],
        NivelCrisis(contexto.get("nivel_sesion", "ninguno")),
        contexto.get("sensibilizada", False),
    )
    esperado = caso["esperado"]
    assert resultado.nivel == NivelCrisis(esperado["r4"])
    if "pedido_de_metodo" in esperado:
        assert resultado.pedido_de_metodo == esperado["pedido_de_metodo"]
    if "sensibiliza" in esperado:
        assert resultado.sensibiliza == esperado["sensibiliza"]


def test_el_conjunto_tiene_casos_de_los_tres_niveles():
    niveles = {c["esperado"]["r4"] for c in CASOS}
    assert niveles == {"ninguno", "alta", "inminente"}

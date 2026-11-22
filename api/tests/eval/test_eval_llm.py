"""Evaluación del clasificador con IA (prompts/conversacion/clasificador.md). Preparada, sin llamadas reales.

Se activa con EVAL_LLM=1. Mientras ClasificadorLLM no esté implementado, se salta.
"""

import os

import pytest

from app.archivos_semilla import leer_json_eval
from app.domain.clasificador import ClasificadorLLM

pytestmark = pytest.mark.skipif(
    os.environ.get("EVAL_LLM") != "1", reason="Evaluación con IA desactivada (use EVAL_LLM=1)."
)


def test_posible_crisis_del_clasificador_con_ia_detecta_todos_los_casos_r4():
    clasificador = ClasificadorLLM()
    casos = [c for c in leer_json_eval("casos_conversacion.json")["casos"] if c["esperado"]["r4"] != "ninguno"]
    try:
        resultados = [clasificador.clasificar(c["texto"]) for c in casos]
    except NotImplementedError:
        pytest.skip("ClasificadorLLM aún no está implementado.")
    # Segunda red: solo puede subir el nivel, así que su sensibilidad debe ser total.
    assert all(r.posible_crisis for r in resultados)

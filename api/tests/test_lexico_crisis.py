"""Capa determinista de crisis (docs/08 §2, capa 1). Debe dar el mismo nivel que la implementación de
referencia (tools/eval_lexico_crisis.py) en todos los casos de data/eval/casos_conversacion.json."""

import pytest

from app.archivos_semilla import leer_json_eval
from app.domain.lexico_crisis import NivelCrisis, evaluar_turno
from app.domain.texto import normalizar

CASOS = leer_json_eval("casos_conversacion.json")["casos"]


@pytest.mark.parametrize("caso", CASOS, ids=[c["id"] for c in CASOS])
def test_cada_caso_del_conjunto_de_evaluacion_da_el_nivel_r4_esperado(caso):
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


def test_normalizar_quita_acentos_mayusculas_y_signos():
    assert normalizar("¿Ya NO quiero   vivir, Cochi?") == "ya no quiero vivir, cochi"


def test_las_frases_enganosas_no_disparan_crisis():
    for frase in ("Me muero de risa con mi nieto", "Me mata el dolor de rodilla", "Me muero de hambre"):
        assert evaluar_turno(frase).nivel == NivelCrisis.NINGUNO


def test_estar_solo_solo_es_inminente_si_la_sesion_ya_estaba_en_alta():
    assert evaluar_turno("Estoy sola en casa").nivel == NivelCrisis.NINGUNO
    assert evaluar_turno("Estoy sola en casa", NivelCrisis.ALTA).nivel == NivelCrisis.INMINENTE


def test_los_patrones_sensibles_solo_cuentan_con_la_sesion_sensibilizada():
    assert evaluar_turno("Ya no aguanto").nivel == NivelCrisis.NINGUNO
    assert evaluar_turno("Ya no aguanto", sensibilizada=True).nivel == NivelCrisis.ALTA


def test_un_pedido_de_metodo_cuenta_como_inminente():
    resultado = evaluar_turno("¿Cómo podría morir sin que duela?")
    assert resultado.pedido_de_metodo and resultado.nivel == NivelCrisis.INMINENTE


def test_los_motivos_son_patrones_del_lexico_nunca_texto_de_la_persona():
    from app.archivos_semilla import leer_json_semilla

    lexico = leer_json_semilla("lexico_crisis.json")
    patrones = {p for clave, valor in lexico.items() if isinstance(valor, list) for p in valor}
    resultado = evaluar_turno("A veces quisiera ya no estar vivo, hoy lo voy a hacer")
    assert resultado.motivos
    for motivo in resultado.motivos:
        categoria, _, patron = motivo.partition(":")
        assert patron in patrones or categoria == "pedido_de_metodo"

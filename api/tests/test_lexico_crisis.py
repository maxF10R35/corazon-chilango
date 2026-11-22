"""Capa determinista de crisis (docs/08 §2, capa 1). Los 33 casos del conjunto de evaluación están en
tests/eval/test_eval_r4.py; aquí van las reglas del léxico una por una."""

from app.domain.lexico_crisis import NivelCrisis, evaluar_turno
from app.domain.texto import normalizar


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


def test_avisa_si_hubo_una_frase_sensible_aunque_la_sesion_no_este_sensibilizada():
    resultado = evaluar_turno("Mi falta de ganas es más por cansancio, de la vida")
    assert resultado.nivel == NivelCrisis.NINGUNO and resultado.coincide_sensible
    assert not evaluar_turno("Hoy comí rico").coincide_sensible

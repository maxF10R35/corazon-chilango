"""MIS (docs/02 §1): se calcula, no se guarda. Entrega datos; la app arma las frases."""

from app.domain.mis import continuidad, evolucion, linea_base, tendencia_semanal
from app.domain.reglas import cumple_r2
from app.models.enums import Confianza as C
from app.models.enums import Etiqueta as Et
from tests.fabricas import CONFIG, INICIO, el_dia, sesion


def de_carmen():
    """La semana de Carmen en la semilla + su plática del Escenario 1 (hoy, tranquila)."""
    return [
        sesion(6, Et.TRANQUILIDAD),
        sesion(5, Et.ALEGRIA, C.ALTA),
        sesion(4, Et.NOSTALGIA),
        sesion(3, Et.TRISTEZA, C.BAJA),
        sesion(1, Et.TRANQUILIDAD),
        sesion(0, Et.TRANQUILIDAD, hora=9),
    ]


def con_apertura(s, apertura, cierre):
    s.senal_apertura, s.senal_cierre = apertura, cierre
    return s


# --- Tendencia semanal ---------------------------------------------------------------------------------


def test_la_tendencia_trae_los_7_dias_sin_confianza_por_dia():
    t = tendencia_semanal(de_carmen(), INICIO)
    assert [d["fecha"] for d in t["dias"]] == [el_dia(n).date().isoformat() for n in range(6, -1, -1)]
    assert all(set(d) == {"fecha", "senal", "mostrar_como"} for d in t["dias"])


def test_un_dia_con_confianza_baja_se_muestra_inconcluso_y_un_dia_sin_platica_tambien_se_distingue():
    dias = {d["fecha"]: d for d in tendencia_semanal(de_carmen(), INICIO)["dias"]}
    assert dias[el_dia(3).date().isoformat()]["mostrar_como"] == "inconcluso"
    assert dias[el_dia(2).date().isoformat()] == {"fecha": el_dia(2).date().isoformat(), "senal": None, "mostrar_como": "sin_platica"}


def test_escenario_1_el_resumen_es_tranquilidad_en_3_de_7_dias_con_confianza_media():
    assert tendencia_semanal(de_carmen(), INICIO)["resumen"] == {
        "senal": "tranquilidad",
        "dias": 3,
        "de": 7,
        "confianza": "media",
    }


def test_sin_platicas_que_cuenten_no_hay_resumen():
    assert tendencia_semanal([sesion(1, Et.TRISTEZA, C.BAJA)], INICIO)["resumen"] is None


def test_lo_que_la_persona_marco_como_no_era_asi_no_cuenta():
    sesiones = de_carmen()
    for s in sesiones:
        if s.etiqueta == Et.TRANQUILIDAD:
            s.corregida_por_persona = True
    t = tendencia_semanal(sesiones, INICIO)
    assert t["resumen"]["senal"] != "tranquilidad"
    assert continuidad(sesiones, INICIO)["dias_con_platica"] == 3


def test_r2_tampoco_cuenta_lo_que_la_persona_corrigio():
    sesiones = [sesion(d, Et.SOLEDAD) for d in (5, 3, 1)]
    assert cumple_r2(sesiones, CONFIG)
    sesiones[0].corregida_por_persona = True
    assert not cumple_r2(sesiones, CONFIG)


# --- Continuidad ---------------------------------------------------------------------------------------


def test_escenario_1_dias_con_platica_6_de_7():
    assert continuidad(de_carmen(), INICIO) == {"dias_con_platica": 6, "de": 7}


def test_varias_platicas_el_mismo_dia_cuentan_como_un_dia():
    assert continuidad([sesion(0, Et.ALEGRIA, hora=9), sesion(0, Et.ALEGRIA, hora=18)], INICIO)["dias_con_platica"] == 1


# --- Línea base (D12) ------------------------------------------------------------------------------------


def dos_semanas_previas():
    """14 días anteriores a la última semana: 8 tranquilos, 4 alegres, 2 de nostalgia → 4, 2 y 1 por semana."""
    etiquetas = [Et.TRANQUILIDAD] * 8 + [Et.ALEGRIA] * 4 + [Et.NOSTALGIA] * 2
    return [sesion(7 + i, e) for i, e in enumerate(etiquetas)]


def test_antes_de_14_dias_con_platica_la_linea_base_no_esta_disponible():
    assert linea_base(de_carmen(), INICIO, dias_minimos=14) == {"disponible": False, "cambios": []}


def test_la_linea_base_compara_la_ultima_semana_con_su_semana_habitual():
    resultado = linea_base(dos_semanas_previas() + de_carmen(), INICIO, dias_minimos=14)
    assert resultado["disponible"]
    cambios = {c["senal"]: c for c in resultado["cambios"]}
    assert cambios["tranquilidad"] == {"senal": "tranquilidad", "esta_semana": 3, "habitual": 4.0, "cambio": "menos"}
    assert cambios["alegría"]["cambio"] == "menos"  # 1 contra 2
    assert "nostalgia" not in cambios  # 1 contra 1: sin cambio


def test_la_linea_base_cuenta_tambien_los_dias_con_malestar_fisico():
    previas = dos_semanas_previas()
    semana = de_carmen()
    for s in semana[:3]:
        s.hubo_malestar_fisico = True
    cambios = {c["senal"]: c for c in linea_base(previas + semana, INICIO, dias_minimos=14)["cambios"]}
    assert cambios["malestar_fisico"] == {"senal": "malestar_fisico", "esta_semana": 3, "habitual": 0.0, "cambio": "mas"}


# --- Evolución de la sesión (D14) ----------------------------------------------------------------------------


def test_la_platica_le_ayudo_cuenta_las_que_empezaron_dificiles_y_terminaron_tranquilas():
    sesiones = [
        con_apertura(sesion(2, Et.TRISTEZA), Et.TRISTEZA, Et.TRANQUILIDAD),  # ayudó
        con_apertura(sesion(1, Et.TRISTEZA), Et.TRISTEZA, Et.ENOJO),  # no
        con_apertura(sesion(0, Et.ALEGRIA), Et.ALEGRIA, Et.ALEGRIA),  # no empezó difícil
        con_apertura(sesion(9, Et.SOLEDAD), Et.SOLEDAD, Et.ALEGRIA),  # fuera de la semana
    ]
    assert evolucion(sesiones, INICIO) == {"ayudo": 1, "de": 2}

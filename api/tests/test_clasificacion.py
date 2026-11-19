"""Moda por sesión y por día (docs/01 §2)."""

from datetime import timezone

from app.domain.clasificacion import etiqueta_de_sesion, senal_del_dia, senales_por_dia
from app.models.enums import Confianza as C
from app.models.enums import Etiqueta as Et
from tests.fabricas import el_dia, sesion


def test_la_sesion_toma_la_moda_de_los_turnos_que_cuentan():
    turnos = [(Et.SOLEDAD, C.MEDIA), (Et.TRISTEZA, C.ALTA), (Et.SOLEDAD, C.ALTA), (Et.ALEGRIA, C.BAJA)]
    assert etiqueta_de_sesion(turnos)[0] == Et.SOLEDAD


def test_en_la_sesion_un_empate_de_etiquetas_lo_gana_el_turno_mas_reciente():
    turnos = [(Et.TRISTEZA, C.MEDIA), (Et.SOLEDAD, C.MEDIA)]
    assert etiqueta_de_sesion(turnos) == (Et.SOLEDAD, C.MEDIA)


def test_en_la_sesion_un_empate_de_confianzas_se_resuelve_con_la_menor():
    turnos = [(Et.SOLEDAD, C.ALTA), (Et.SOLEDAD, C.MEDIA)]
    assert etiqueta_de_sesion(turnos) == (Et.SOLEDAD, C.MEDIA)


def test_si_ningun_turno_cuenta_se_guarda_la_ultima_etiqueta_con_confianza_baja():
    turnos = [(Et.TRISTEZA, C.BAJA), (Et.ENOJO, C.BAJA)]
    assert etiqueta_de_sesion(turnos) == (Et.ENOJO, C.BAJA)


def test_una_sesion_sin_turnos_es_inconclusa():
    assert etiqueta_de_sesion([]) == (Et.INCONCLUSO, C.BAJA)


def test_la_senal_del_dia_es_la_moda_de_sus_platicas():
    del_dia = [
        sesion(0, Et.SOLEDAD, C.MEDIA, hora=9),
        sesion(0, Et.ALEGRIA, C.ALTA, hora=13),
        sesion(0, Et.SOLEDAD, C.ALTA, hora=20),
    ]
    assert senal_del_dia(del_dia) == (Et.SOLEDAD, C.MEDIA)


def test_en_el_dia_un_empate_lo_gana_la_platica_mas_reciente():
    del_dia = [sesion(0, Et.TRISTEZA, hora=9), sesion(0, Et.NOSTALGIA, hora=18)]
    assert senal_del_dia(del_dia)[0] == Et.NOSTALGIA


def test_un_dia_solo_con_platicas_de_confianza_baja_es_inconcluso():
    del_dia = [sesion(0, Et.TRISTEZA, C.BAJA)]
    assert senal_del_dia(del_dia) == (Et.INCONCLUSO, C.BAJA)


def test_los_dias_se_cuentan_en_hora_de_la_ciudad_de_mexico():
    # 23:30 en CDMX del 20/11 es 05:30 UTC del 21/11: debe contar como 20/11.
    noche = sesion(3, Et.NOSTALGIA, hora=23, minuto=30)
    noche.inicio = noche.inicio.astimezone(timezone.utc)
    temprano = sesion(2, Et.TRISTEZA, hora=8)
    dias = senales_por_dia([temprano, noche])
    assert list(dias) == [el_dia(3).date(), el_dia(2).date()]
    assert dias[el_dia(3).date()] == (Et.NOSTALGIA, C.MEDIA)


def test_las_senales_por_dia_solo_incluyen_dias_con_platica_en_orden():
    dias = senales_por_dia([sesion(1, Et.ALEGRIA), sesion(5, Et.SOLEDAD)])
    assert list(dias) == [el_dia(5).date(), el_dia(1).date()]

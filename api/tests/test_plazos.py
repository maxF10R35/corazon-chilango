"""Tolerancias, vencimientos y revisión del reloj (docs/01 §6)."""

from datetime import timedelta

import pytest

from app.domain.plazos import esta_vencida, revisar_reloj, tolerancia, vence_en
from app.models.enums import EstadoAlerta as E
from app.models.enums import EstadoVinculo
from app.models.enums import NivelAlerta as N
from app.models.enums import Regla
from tests.fabricas import (
    ANA,
    CONFIG,
    COORD,
    MARCO,
    ROBERTO,
    ULTIMA_PLATICA_LUIS,
    alerta,
    alerta_en,
    contexto_luis,
    en,
    vinculo,
)


@pytest.mark.parametrize(
    "nivel, posicion, horas",
    [
        (N.UNO, 0, 24),
        (N.UNO, 1, 23),
        (N.UNO, 2, 22),
        (N.DOS, 0, 6),
        (N.DOS, 1, 5),
        (N.DOS, 2, 4),
        (N.TRES, 0, 1.5),
        (N.TRES, 1, 0.5),
        (N.TRES, 2, 0.5),
    ],
)
def test_tolerancia_baja_1_hora_por_cada_persona_de_la_cadena(nivel, posicion, horas):
    assert tolerancia(nivel, posicion, CONFIG) == timedelta(hours=horas)


def test_la_tolerancia_nunca_baja_de_30_minutos():
    assert tolerancia(N.DOS, 20, CONFIG) == timedelta(minutes=30)


def test_el_plazo_cuenta_desde_que_la_recibe_la_persona_responsable():
    a = alerta_en(E.SIN_RESPUESTA, inicio=en(6))  # nivel 2, persona 2
    assert vence_en(a, CONFIG) == en(11)


def test_la_alerta_vence_a_la_hora_exacta():
    a = alerta(E.NOTIFICADA, nivel=N.TRES, regla=Regla.R4)
    assert not esta_vencida(a, en(1.5) - timedelta(minutes=1), CONFIG)
    assert esta_vencida(a, en(1.5), CONFIG)


def test_escenario_2_ana_6_h_luego_marco_5_h_luego_coordinacion():
    a = alerta(E.NOTIFICADA)  # R2, nivel 2, Ana desde el lunes 09:00
    ctx = contexto_luis(alertas=[a])

    revisar_reloj([ctx], en(6), CONFIG)
    assert (a.estado, a.responsable_id, vence_en(a, CONFIG)) == (E.SIN_RESPUESTA, MARCO, en(11))

    revisar_reloj([ctx], en(11), CONFIG)
    assert (a.estado, a.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, COORD)
    assert vence_en(a, CONFIG) == en(15)


def test_un_salto_grande_del_reloj_aplica_los_vencimientos_en_orden_y_a_su_hora():
    a = alerta(E.NOTIFICADA)
    resultado = revisar_reloj([contexto_luis(alertas=[a])], en(24), CONFIG)
    assert [(e.a_estado, e.fecha) for e in resultado.eventos] == [
        (E.SIN_RESPUESTA, en(6)),
        (E.PENDIENTE_SEGUIMIENTO_HUMANO, en(11)),
    ]


def test_antes_del_vencimiento_no_cambia_nada():
    a = alerta(E.NOTIFICADA)
    resultado = revisar_reloj([contexto_luis(alertas=[a])], en(5.9), CONFIG)
    assert resultado.eventos == [] and (a.estado, a.responsable_id) == (E.NOTIFICADA, ANA)


def test_revisar_el_reloj_dos_veces_no_repite_nada():
    a = alerta(E.NOTIFICADA)
    ctx = contexto_luis(alertas=[a])
    revisar_reloj([ctx], en(6), CONFIG)
    segunda = revisar_reloj([ctx], en(6), CONFIG)
    assert segunda.eventos == [] and segunda.alertas_nuevas == []


def test_pendiente_con_coordinacion_ya_no_escala_mas():
    a = alerta_en(E.PENDIENTE_SEGUIMIENTO_HUMANO, inicio=en(11))
    resultado = revisar_reloj([contexto_luis(alertas=[a])], en(48), CONFIG)
    assert resultado.eventos == [] and a.responsable_id == COORD


def test_las_alertas_cerradas_no_se_tocan():
    a = alerta(E.ATENDIDA)
    resultado = revisar_reloj([contexto_luis(alertas=[a])], en(48), CONFIG)
    assert resultado.eventos == [] and a.estado == E.ATENDIDA


def test_sin_familiares_la_inactividad_no_crea_alerta():
    ctx = contexto_luis(vinculos=[vinculo(ROBERTO, None, EstadoVinculo.SOLICITUD_PENDIENTE)])
    resultado = revisar_reloj([ctx], ULTIMA_PLATICA_LUIS + timedelta(days=3), CONFIG)
    assert resultado.alertas_nuevas == [] and ctx.alertas == []


def test_revisar_el_reloj_crea_la_alerta_r3_una_sola_vez():
    ctx = contexto_luis()
    momento = ULTIMA_PLATICA_LUIS + timedelta(days=3)

    primera = revisar_reloj([ctx], momento, CONFIG)
    assert [(a.regla, a.nivel, a.estado, a.responsable_id) for a in primera.alertas_nuevas] == [
        (Regla.R3, N.UNO, E.NOTIFICADA, ANA)
    ]

    segunda = revisar_reloj([ctx], momento + timedelta(hours=1), CONFIG)
    assert segunda.alertas_nuevas == []


# --- v2: nivel 4 y R5 ----------------------------------------------------------------------------


@pytest.mark.parametrize("posicion", [0, 2])
def test_el_nivel_4_tiene_15_minutos_aunque_sea_menos_que_el_minimo_de_30(posicion):
    assert tolerancia(N.CUATRO, posicion, CONFIG) == timedelta(minutes=15)


def test_r5_tiene_72_horas_y_baja_1_hora_por_cada_salto():
    assert vence_en(alerta(regla=Regla.R5, nivel=None), CONFIG) == en(72)
    assert vence_en(alerta(regla=Regla.R5, nivel=None, posicion=1, inicio=en(72)), CONFIG) == en(72 + 71)


def test_r5_tambien_pasa_al_siguiente_cuando_vence():
    a = alerta(regla=Regla.R5, nivel=None)
    revisar_reloj([contexto_luis(alertas=[a])], en(72), CONFIG)
    assert (a.estado, a.responsable_id) == (E.SIN_RESPUESTA, MARCO)


def test_revisar_el_reloj_agrupa_los_eventos_por_alerta_para_poder_guardarlos():
    vencida = alerta(E.NOTIFICADA, id=7)
    ctx_luis = contexto_luis(alertas=[vencida])
    ctx_sin_alertas = contexto_luis()
    momento = ULTIMA_PLATICA_LUIS + timedelta(days=3)
    resultado = revisar_reloj([ctx_luis, ctx_sin_alertas], momento, CONFIG)
    (nueva,) = resultado.alertas_nuevas  # R3 del segundo contexto
    por_alerta = {id(a): eventos for a, eventos in resultado.por_alerta}
    assert set(por_alerta) == {id(vencida), id(nueva)}
    assert sum(len(e) for e in por_alerta.values()) == len(resultado.eventos)

"""Máquina de estados de la alerta (docs/01 §5). Una prueba por flecha y las transiciones inválidas."""

import pytest

from app.domain.cadena import Responsable
from app.domain.estados import SISTEMA, TransicionInvalida, transicionar
from app.domain.estados import EventoTransicion as Ev
from app.models.enums import EstadoAlerta as E
from app.models.enums import NivelAlerta, TipoResponsable
from tests.fabricas import (
    ANA,
    COORD,
    LUIS,
    MARCO,
    ROBERTO,
    alerta,
    alerta_en,
    cadena_luis,
    en,
)

ABIERTOS = [
    E.NUEVA,
    E.NOTIFICADA,
    E.EN_REVISION,
    E.SIN_RESPUESTA,
    E.PENDIENTE_SEGUIMIENTO_HUMANO,
]
CON_ACCION_HUMANA = [
    E.NOTIFICADA,
    E.EN_REVISION,
    E.SIN_RESPUESTA,
    E.PENDIENTE_SEGUIMIENTO_HUMANO,
]
FINALES = [E.ATENDIDA, E.DESCARTADA, E.CERRADA_POR_REVOCACION]


def pasos(eventos):
    return [(e.de_estado, e.a_estado) for e in eventos]


def test_existen_exactamente_los_8_estados_validos():
    assert {e.value for e in E} == {
        "Nueva",
        "Notificada",
        "En revisión",
        "Atendida",
        "Descartada",
        "Sin respuesta",
        "Pendiente de seguimiento humano",
        "Cerrada por revocación",
    }


# --- Flechas válidas -------------------------------------------------------------------------


def test_nueva_pasa_a_notificada_automaticamente():
    a = alerta(E.NUEVA)
    eventos = transicionar(a, Ev.NOTIFICAR, SISTEMA, en(0))
    assert a.estado == E.NOTIFICADA
    assert [(e.de_estado, e.a_estado, e.actor_id) for e in eventos] == [
        (E.NUEVA, E.NOTIFICADA, SISTEMA)
    ]


def test_abrir_el_detalle_pasa_de_notificada_a_en_revision():
    a = alerta(E.NOTIFICADA)
    eventos = transicionar(a, Ev.ABRIR, ANA, en(1))
    assert a.estado == E.EN_REVISION
    assert pasos(eventos) == [(E.NOTIFICADA, E.EN_REVISION)]


@pytest.mark.parametrize("estado", CON_ACCION_HUMANA)
def test_llame_o_visite_pasa_a_atendida_y_registra_quien_y_cuando(estado):
    a = alerta_en(estado)
    eventos = transicionar(a, Ev.ATENDER, ANA, en(2), motivo="Llamé, ya platicamos")
    assert a.estado == E.ATENDIDA
    assert (a.cerrada_en, a.cerrada_por, a.motivo_cierre) == (en(2), ANA, "Llamé, ya platicamos")
    assert pasos(eventos) == [(estado, E.ATENDIDA)]


@pytest.mark.parametrize("estado", CON_ACCION_HUMANA)
def test_descarte_con_motivo_pasa_a_descartada(estado):
    a = alerta_en(estado)
    transicionar(a, Ev.DESCARTAR, MARCO, en(2), motivo="Ya estaba acompañado")
    assert a.estado == E.DESCARTADA
    assert (a.cerrada_por, a.motivo_cierre) == (MARCO, "Ya estaba acompañado")


def test_vence_el_plazo_de_la_persona_1_y_pasa_a_sin_respuesta_con_la_persona_2():
    a = alerta(E.NOTIFICADA)
    eventos = transicionar(a, Ev.VENCER, SISTEMA, en(6), cadena=cadena_luis())
    assert a.estado == E.SIN_RESPUESTA
    assert (a.responsable_tipo, a.responsable_id, a.posicion_cadena) == (
        TipoResponsable.FAMILIAR,
        MARCO,
        1,
    )
    assert a.inicio_responsable == en(6)
    assert pasos(eventos) == [(E.NOTIFICADA, E.SIN_RESPUESTA)]


def test_no_puedo_atender_pasa_al_siguiente_de_inmediato():
    a = alerta(E.EN_REVISION)
    eventos = transicionar(a, Ev.NO_PUEDO_ATENDER, ANA, en(1), cadena=cadena_luis())
    assert (a.estado, a.responsable_id, a.inicio_responsable) == (E.SIN_RESPUESTA, MARCO, en(1))
    assert eventos[0].actor_id == ANA


def test_sin_respuesta_se_reasigna_al_siguiente_familiar_si_quedan():
    cadena = [
        Responsable(TipoResponsable.FAMILIAR, ANA),
        Responsable(TipoResponsable.FAMILIAR, MARCO),
        Responsable(TipoResponsable.FAMILIAR, ROBERTO),
        Responsable(TipoResponsable.COORDINACION, COORD),
    ]
    a = alerta_en(E.SIN_RESPUESTA, inicio=en(6))
    eventos = transicionar(a, Ev.VENCER, SISTEMA, en(11), cadena=cadena)
    assert (a.estado, a.responsable_id, a.posicion_cadena) == (E.SIN_RESPUESTA, ROBERTO, 2)
    assert pasos(eventos) == [(E.SIN_RESPUESTA, E.SIN_RESPUESTA)]
    assert eventos[0].motivo


def test_vence_el_ultimo_familiar_y_pasa_a_pendiente_con_coordinacion():
    a = alerta_en(E.SIN_RESPUESTA, inicio=en(6))
    eventos = transicionar(a, Ev.VENCER, SISTEMA, en(11), cadena=cadena_luis())
    assert a.estado == E.PENDIENTE_SEGUIMIENTO_HUMANO
    assert (a.responsable_tipo, a.responsable_id, a.posicion_cadena) == (
        TipoResponsable.COORDINACION,
        COORD,
        2,
    )
    assert pasos(eventos) == [(E.SIN_RESPUESTA, E.PENDIENTE_SEGUIMIENTO_HUMANO)]


def test_sin_contacto_alterno_pasa_a_sin_respuesta_y_a_pendiente_en_el_mismo_momento():
    cadena = [
        Responsable(TipoResponsable.FAMILIAR, ANA),
        Responsable(TipoResponsable.COORDINACION, COORD),
    ]
    a = alerta(E.NOTIFICADA)
    eventos = transicionar(a, Ev.VENCER, SISTEMA, en(6), cadena=cadena)
    assert [(e.de_estado, e.a_estado, e.fecha) for e in eventos] == [
        (E.NOTIFICADA, E.SIN_RESPUESTA, en(6)),
        (E.SIN_RESPUESTA, E.PENDIENTE_SEGUIMIENTO_HUMANO, en(6)),
    ]
    assert a.responsable_id == COORD


def test_sin_consentimiento_de_escalamiento_queda_pendiente_sin_asignar_y_con_motivo():
    cadena = [
        Responsable(TipoResponsable.FAMILIAR, ANA),
        Responsable(TipoResponsable.FAMILIAR, MARCO),
    ]
    a = alerta_en(E.SIN_RESPUESTA, inicio=en(6))
    eventos = transicionar(a, Ev.VENCER, SISTEMA, en(11), cadena=cadena)
    assert a.estado == E.PENDIENTE_SEGUIMIENTO_HUMANO
    assert a.responsable_tipo is None and a.responsable_id is None
    assert "escalamiento" in eventos[-1].motivo


@pytest.mark.parametrize("estado", ABIERTOS)
def test_revocar_cierra_cualquier_alerta_abierta(estado):
    a = alerta_en(estado)
    eventos = transicionar(a, Ev.REVOCAR, LUIS, en(3), motivo="Dejó de compartir")
    assert a.estado == E.CERRADA_POR_REVOCACION
    assert (a.cerrada_en, a.cerrada_por) == (en(3), LUIS)
    assert pasos(eventos) == [(estado, E.CERRADA_POR_REVOCACION)]


def test_subir_de_nivel_no_cambia_el_estado_ni_el_responsable_y_reinicia_el_plazo():
    a = alerta_en(E.SIN_RESPUESTA, inicio=en(6))
    eventos = transicionar(a, Ev.SUBIR_NIVEL, SISTEMA, en(7), nivel=NivelAlerta.TRES)
    assert (a.estado, a.nivel, a.responsable_id) == (E.SIN_RESPUESTA, NivelAlerta.TRES, MARCO)
    assert a.inicio_responsable == en(7)
    assert pasos(eventos) == [(E.SIN_RESPUESTA, E.SIN_RESPUESTA)]
    assert "nivel 3" in eventos[0].motivo


def test_cada_evento_registra_fecha_y_actor():
    a = alerta(E.NOTIFICADA)
    (evento,) = transicionar(a, Ev.ABRIR, ANA, en(1))
    assert (evento.fecha, evento.actor_id, evento.alerta_id) == (en(1), ANA, a.id)


# --- Transiciones inválidas ------------------------------------------------------------------


@pytest.mark.parametrize("estado", CON_ACCION_HUMANA)
@pytest.mark.parametrize("evento", [Ev.ATENDER, Ev.DESCARTAR])
def test_el_sistema_nunca_marca_una_alerta_como_atendida_ni_descartada(estado, evento):
    with pytest.raises(TransicionInvalida):
        transicionar(alerta_en(estado), evento, SISTEMA, en(1), motivo="automático")


@pytest.mark.parametrize("estado", FINALES)
@pytest.mark.parametrize("evento", list(Ev))
def test_los_estados_finales_no_se_reabren(estado, evento):
    a = alerta(estado)
    with pytest.raises(TransicionInvalida):
        transicionar(
            a, evento, ANA, en(1), motivo="x", cadena=cadena_luis(), nivel=NivelAlerta.TRES
        )
    assert a.estado == estado


def test_no_se_notifica_dos_veces():
    with pytest.raises(TransicionInvalida):
        transicionar(alerta(E.NOTIFICADA), Ev.NOTIFICAR, SISTEMA, en(1))


def test_solo_se_abre_una_alerta_notificada():
    with pytest.raises(TransicionInvalida):
        transicionar(alerta_en(E.SIN_RESPUESTA), Ev.ABRIR, MARCO, en(7))


def test_una_alerta_nueva_no_admite_acciones_hasta_notificarse():
    with pytest.raises(TransicionInvalida):
        transicionar(alerta(E.NUEVA), Ev.ATENDER, ANA, en(1), motivo="Llamé")


def test_pendiente_de_seguimiento_humano_ya_no_vence():
    a = alerta_en(E.PENDIENTE_SEGUIMIENTO_HUMANO)
    with pytest.raises(TransicionInvalida):
        transicionar(a, Ev.VENCER, SISTEMA, en(48), cadena=cadena_luis())


def test_coordinacion_no_puede_pasar_la_alerta_a_nadie_mas():
    a = alerta_en(E.PENDIENTE_SEGUIMIENTO_HUMANO)
    with pytest.raises(TransicionInvalida):
        transicionar(a, Ev.NO_PUEDO_ATENDER, COORD, en(12), cadena=cadena_luis())


def test_descartar_exige_motivo():
    with pytest.raises(TransicionInvalida):
        transicionar(alerta(E.NOTIFICADA), Ev.DESCARTAR, ANA, en(1), motivo=None)


@pytest.mark.parametrize("nivel", [NivelAlerta.UNO, NivelAlerta.DOS])
def test_el_nivel_nunca_baja_ni_se_repite(nivel):
    with pytest.raises(TransicionInvalida):
        transicionar(alerta(E.NOTIFICADA, nivel=NivelAlerta.DOS), Ev.SUBIR_NIVEL, SISTEMA, en(1), nivel=nivel)


# --- v2: R4 inminente pasa a Coordinación de inmediato (mismas flechas) --------------------------


def test_escalar_a_coordinacion_desde_notificada_usa_las_mismas_flechas_en_el_mismo_momento():
    a = alerta(E.NOTIFICADA, nivel=NivelAlerta.CUATRO)
    eventos = transicionar(a, Ev.ESCALAR_A_COORDINACION, SISTEMA, en(0), cadena=cadena_luis())
    assert [(e.de_estado, e.a_estado, e.fecha) for e in eventos] == [
        (E.NOTIFICADA, E.SIN_RESPUESTA, en(0)),
        (E.SIN_RESPUESTA, E.PENDIENTE_SEGUIMIENTO_HUMANO, en(0)),
    ]
    assert (a.responsable_id, a.posicion_cadena) == (COORD, 2)  # Ana y Marco ya la recibieron


def test_escalar_a_coordinacion_desde_sin_respuesta_es_un_solo_paso():
    a = alerta_en(E.SIN_RESPUESTA)
    eventos = transicionar(a, Ev.ESCALAR_A_COORDINACION, SISTEMA, en(7), cadena=cadena_luis())
    assert pasos(eventos) == [(E.SIN_RESPUESTA, E.PENDIENTE_SEGUIMIENTO_HUMANO)]


def test_escalar_sin_consentimiento_de_escalamiento_queda_sin_asignar_y_todos_la_recibieron():
    cadena = [
        Responsable(TipoResponsable.FAMILIAR, ANA),
        Responsable(TipoResponsable.FAMILIAR, MARCO),
    ]
    a = alerta(E.NOTIFICADA, nivel=NivelAlerta.CUATRO)
    transicionar(a, Ev.ESCALAR_A_COORDINACION, SISTEMA, en(0), cadena=cadena)
    assert (a.estado, a.responsable_id, a.posicion_cadena) == (
        E.PENDIENTE_SEGUIMIENTO_HUMANO,
        None,
        2,
    )


def test_solo_el_sistema_escala_a_coordinacion():
    with pytest.raises(TransicionInvalida):
        transicionar(alerta(E.NOTIFICADA), Ev.ESCALAR_A_COORDINACION, ANA, en(0), cadena=cadena_luis())

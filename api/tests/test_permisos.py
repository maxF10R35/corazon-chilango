"""Matriz de permisos (docs/03): una prueba por celda y los casos que la demo debe probar."""

from datetime import timedelta

import pytest

from app.domain.permisos import Accion as A
from app.domain.permisos import Actor, Recurso, Rol, puede
from app.models.enums import EstadoAlerta as E
from app.models.enums import TipoConsentimiento as T
from tests.fabricas import (
    ANA,
    COORD,
    INICIO,
    LUIS,
    MARCO,
    ROBERTO,
    alerta,
    alerta_en,
    consentimiento,
    contexto_luis,
    en,
    no_puedo_atender,
)

PERSONA = Actor(LUIS, Rol.PERSONA_MAYOR)
OTRA_PERSONA = Actor("P-0012", Rol.PERSONA_MAYOR)
PRINCIPAL = Actor(ANA, Rol.FAMILIAR)
ALTERNO = Actor(MARCO, Rol.FAMILIAR)
PENDIENTE = Actor(ROBERTO, Rol.FAMILIAR)
COORDINACION = Actor(COORD, Rol.COORDINACION)
DEMO = Actor("DEMO", Rol.DEMO)


def recurso(alerta_=None, ctx=None, ahora=INICIO):
    return Recurso(ctx=ctx or contexto_luis(), alerta=alerta_, ahora=ahora)


# --- Persona mayor -----------------------------------------------------------------------------


def test_la_persona_consulta_su_historial_de_senales_y_sus_alertas():
    for accion in (A.VER_HISTORIAL_SENALES, A.VER_ALERTAS):
        assert puede(PERSONA, accion, recurso())
    assert puede(PERSONA, A.VER_ALERTA, recurso(alerta()))


@pytest.mark.parametrize(
    "accion",
    [
        A.MODIFICAR_CONSENTIMIENTO,
        A.RESPONDER_SOLICITUD,
        A.GESTIONAR_MEDICAMENTOS,
        A.MODIFICAR_PAUSA,
        A.MARCAR_NO_ERA_ASI,
    ],
)
def test_la_persona_modifica_consentimientos_familiares_medicamentos_y_pausa(accion):
    assert puede(PERSONA, accion, recurso())


def test_la_persona_revoca_accesos_pero_no_cierra_alertas():
    assert not puede(PERSONA, A.ATENDER_ALERTA, recurso(alerta()))


def test_una_persona_no_ve_los_datos_de_otra():
    assert not puede(OTRA_PERSONA, A.VER_HISTORIAL_SENALES, recurso())
    assert not puede(OTRA_PERSONA, A.MODIFICAR_CONSENTIMIENTO, recurso())


# --- Familiar principal ------------------------------------------------------------------------


def test_el_principal_ve_la_tendencia_y_las_alertas():
    for accion in (A.VER_TENDENCIA, A.VER_ALERTAS, A.SOLICITAR_APOYO):
        assert puede(PRINCIPAL, accion, recurso())
    assert puede(PRINCIPAL, A.VER_ALERTA, recurso(alerta()))


def test_el_principal_ve_medicamentos_solo_con_permiso():
    assert not puede(PRINCIPAL, A.VER_MEDICAMENTOS, recurso())
    assert puede(PRINCIPAL, A.VER_MEDICAMENTOS, recurso(ctx=contexto_luis(medicamentos=True)))


def test_el_principal_abre_atiende_o_pasa_la_alerta_que_tiene_asignada():
    for accion in (A.ABRIR_ALERTA, A.ATENDER_ALERTA, A.NO_PUEDO_ATENDER):
        assert puede(PRINCIPAL, accion, recurso(alerta(E.NOTIFICADA)))


def test_caso_3_el_familiar_nunca_modifica_un_consentimiento():
    assert not puede(PRINCIPAL, A.MODIFICAR_CONSENTIMIENTO, recurso())


def test_nadie_atiende_una_alerta_ya_cerrada():
    assert not puede(PRINCIPAL, A.ATENDER_ALERTA, recurso(alerta(E.ATENDIDA)))


# --- Contacto alterno y jerarquía ----------------------------------------------------------------


def test_caso_2_el_alterno_no_ve_una_alerta_que_no_le_llego():
    assert not puede(ALTERNO, A.VER_ALERTA, recurso(alerta(E.NOTIFICADA)))


def test_el_alterno_ve_y_atiende_la_alerta_que_le_llego():
    escalada = alerta_en(E.SIN_RESPUESTA)
    for accion in (A.VER_ALERTA, A.ATENDER_ALERTA, A.NO_PUEDO_ATENDER):
        assert puede(ALTERNO, accion, recurso(escalada))


def test_el_alterno_no_ve_la_tendencia():
    assert not puede(ALTERNO, A.VER_TENDENCIA, recurso())


def test_tras_vencer_su_plazo_el_principal_sigue_viendo_y_puede_atender():
    escalada = alerta_en(E.SIN_RESPUESTA)
    assert puede(PRINCIPAL, A.VER_ALERTA, recurso(escalada))
    assert puede(PRINCIPAL, A.ATENDER_ALERTA, recurso(escalada))
    # pero ya no la tiene asignada: no la abre ni la pasa
    assert not puede(PRINCIPAL, A.ABRIR_ALERTA, recurso(escalada))
    assert not puede(PRINCIPAL, A.NO_PUEDO_ATENDER, recurso(escalada))


def test_caso_7_quien_marco_no_puedo_atender_queda_en_solo_lectura():
    escalada = alerta_en(E.SIN_RESPUESTA)
    ctx = contexto_luis(alertas=[escalada], acciones=[no_puedo_atender(ANA)])
    assert puede(PRINCIPAL, A.VER_ALERTA, recurso(escalada, ctx))
    assert not puede(PRINCIPAL, A.ATENDER_ALERTA, recurso(escalada, ctx))


def test_en_pendiente_los_familiares_que_la_recibieron_aun_pueden_atenderla():
    pendiente = alerta_en(E.PENDIENTE_SEGUIMIENTO_HUMANO)
    assert puede(ALTERNO, A.ATENDER_ALERTA, recurso(pendiente))


# --- Solicitud pendiente --------------------------------------------------------------------------


def test_caso_1_con_solicitud_pendiente_no_ve_nada_de_la_persona():
    for accion in (A.VER_TENDENCIA, A.VER_ALERTAS, A.VER_MEDICAMENTOS, A.SOLICITAR_APOYO):
        assert not puede(PENDIENTE, accion, recurso())
    assert not puede(PENDIENTE, A.VER_ALERTA, recurso(alerta()))


def test_un_familiar_sin_vinculo_puede_solicitar_acceso():
    assert puede(Actor("F-NUEVO", Rol.FAMILIAR), A.SOLICITAR_ACCESO, recurso())


# --- Coordinación -----------------------------------------------------------------------------------


def test_caso_4_coordinacion_no_ve_tendencia_ni_historial():
    assert not puede(COORDINACION, A.VER_TENDENCIA, recurso())
    assert not puede(COORDINACION, A.VER_HISTORIAL_SENALES, recurso())


def test_coordinacion_ve_telefono_y_atiende_solo_en_pendiente_de_seguimiento_humano():
    pendiente = alerta_en(E.PENDIENTE_SEGUIMIENTO_HUMANO)
    for accion in (A.VER_ALERTA, A.VER_TELEFONO, A.ATENDER_ALERTA):
        assert puede(COORDINACION, accion, recurso(pendiente))


def test_coordinacion_no_ve_la_alerta_ni_el_telefono_mientras_la_familia_puede_responder():
    escalada = alerta_en(E.SIN_RESPUESTA)
    assert not puede(COORDINACION, A.VER_ALERTA, recurso(escalada))
    assert not puede(COORDINACION, A.VER_TELEFONO, recurso(escalada))


def test_sin_consentimiento_de_escalamiento_coordinacion_no_ve_la_alerta():
    sin_asignar = alerta_en(
        E.PENDIENTE_SEGUIMIENTO_HUMANO, responsable_id=None, responsable_tipo=None
    )
    ctx = contexto_luis(escalamiento=False)
    assert not puede(COORDINACION, A.VER_ALERTA, recurso(sin_asignar, ctx))


def test_si_la_persona_retira_el_escalamiento_coordinacion_deja_de_ver_la_alerta_asignada():
    asignada = alerta_en(E.PENDIENTE_SEGUIMIENTO_HUMANO)
    ctx = contexto_luis(escalamiento=False)
    for accion in (A.VER_ALERTA, A.VER_TELEFONO, A.ATENDER_ALERTA):
        assert not puede(COORDINACION, accion, recurso(asignada, ctx))


# --- Revocación y permiso vencido --------------------------------------------------------------------


def test_caso_5_tras_revocar_el_familiar_no_ve_nada():
    ctx = contexto_luis(
        consentimientos=[consentimiento(T.COMPARTIR_FAMILIAR, revocado_en=en(1))]
    )
    cerrada = alerta(E.CERRADA_POR_REVOCACION)
    for accion in (A.VER_TENDENCIA, A.VER_ALERTAS):
        assert not puede(PRINCIPAL, accion, recurso(ctx=ctx, ahora=en(2)))
    assert not puede(PRINCIPAL, A.VER_ALERTA, recurso(cerrada, ctx, en(2)))


def test_caso_6_con_permiso_vencido_el_familiar_no_ve_nada():
    ctx = contexto_luis(
        consentimientos=[
            consentimiento(T.COMPARTIR_FAMILIAR, vence_en=INICIO - timedelta(days=1))
        ]
    )
    for accion in (A.VER_TENDENCIA, A.VER_ALERTAS):
        assert not puede(PRINCIPAL, accion, recurso(ctx=ctx))


# --- Demo -------------------------------------------------------------------------------------------


def test_demo_solo_controla_el_reloj_la_semilla_y_la_bitacora():
    for accion in (A.ADELANTAR_RELOJ, A.REINICIAR_DEMO, A.VER_BITACORA):
        assert puede(DEMO, accion, Recurso(ctx=None, ahora=INICIO))
    assert not puede(DEMO, A.VER_TENDENCIA, recurso())


@pytest.mark.parametrize("actor", [PERSONA, PRINCIPAL, ALTERNO, COORDINACION])
def test_nadie_mas_adelanta_el_reloj_ni_reinicia_la_demo(actor):
    assert not puede(actor, A.ADELANTAR_RELOJ, Recurso(ctx=None, ahora=INICIO))
    assert not puede(actor, A.REINICIAR_DEMO, Recurso(ctx=None, ahora=INICIO))

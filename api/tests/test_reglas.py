"""Reglas R1–R4, niveles y "una sola alerta abierta por persona" (docs/01 §3)."""

from datetime import timedelta

from app.domain.plazos import vence_en
from app.domain.reglas import Disparo, aplicar_disparo, cumple_r2, evaluar_r3, evaluar_reglas, nivel_de
from app.models.enums import Confianza as C
from app.models.enums import EstadoAlerta as E
from app.models.enums import Etiqueta as Et
from app.models.enums import NivelAlerta as N
from app.models.enums import EstadoVinculo, Regla, ReglaAlerta
from tests.fabricas import (
    ANA,
    CONFIG,
    COORD,
    INICIO,
    MARCO,
    ROBERTO,
    ULTIMA_PLATICA_LUIS,
    alerta,
    alerta_en,
    contexto_luis,
    en,
    sesion,
    sesiones_semilla_luis,
    vinculo,
)

ABIERTOS = {E.NUEVA, E.NOTIFICADA, E.EN_REVISION, E.SIN_RESPUESTA, E.PENDIENTE_SEGUIMIENTO_HUMANO}


def reglas(disparos):
    return [(d.regla, d.nivel) for d in disparos]


# --- Niveles ---------------------------------------------------------------------------------


def test_el_nivel_de_cada_regla_de_bienestar_sale_de_la_configuracion():
    bienestar = [Regla.R1, Regla.R2, Regla.R3, Regla.R4]
    assert [nivel_de(r, CONFIG) for r in bienestar] == [N.UNO, N.DOS, N.UNO, N.TRES]


def test_r5_no_tiene_nivel_de_bienestar():
    assert Regla.R5 not in CONFIG.nivel_por_regla


def test_r1_es_nivel_1_y_basta_la_frase_sin_confirmacion():
    assert reglas(evaluar_reglas(contexto_luis(), INICIO, CONFIG, solicitud_aviso=True)) == [
        (Regla.R1, N.UNO)
    ]


def test_r4_es_nivel_3():
    assert reglas(evaluar_reglas(contexto_luis(), INICIO, CONFIG, frase_crisis=True)) == [
        (Regla.R4, N.TRES)
    ]


def test_sin_consentimiento_ninguna_regla_crea_alerta_ni_siquiera_r4():
    ctx = contexto_luis(compartir=False)
    disparos = evaluar_reglas(
        ctx,
        INICIO,
        CONFIG,
        solicitud_aviso=True,
        frase_crisis=True,
        sesion_nueva=sesion(0, Et.SOLEDAD, C.ALTA),
    )
    assert disparos == []
    assert evaluar_r3(ctx, ULTIMA_PLATICA_LUIS + timedelta(days=5), CONFIG) is None


# --- R2: patrón repetido en días con plática ---------------------------------------------------


def test_r2_no_dispara_con_2_de_5_dias():
    dias = [
        sesion(5, Et.TRANQUILIDAD),
        sesion(4, Et.SOLEDAD),
        sesion(3, Et.TRANQUILIDAD),
        sesion(2, Et.TRISTEZA),
        sesion(1, Et.ALEGRIA),
    ]
    assert not cumple_r2(dias, CONFIG)


def test_r2_dispara_con_3_de_5_dias_de_tristeza_o_soledad():
    dias = [
        sesion(5, Et.SOLEDAD),
        sesion(4, Et.TRANQUILIDAD),
        sesion(3, Et.TRISTEZA),
        sesion(2, Et.TRANQUILIDAD),
        sesion(1, Et.SOLEDAD),
    ]
    assert cumple_r2(dias, CONFIG)


def test_r2_no_cuenta_la_confianza_baja():
    dias = [
        sesion(5, Et.SOLEDAD),
        sesion(4, Et.TRANQUILIDAD),
        sesion(3, Et.TRISTEZA, C.BAJA),
        sesion(2, Et.TRANQUILIDAD),
        sesion(1, Et.SOLEDAD),
    ]
    assert not cumple_r2(dias, CONFIG)


def test_r2_tres_platicas_el_mismo_dia_cuentan_como_un_solo_dia():
    dias = [
        sesion(3, Et.TRANQUILIDAD),
        sesion(2, Et.SOLEDAD, hora=9),
        sesion(2, Et.SOLEDAD, hora=13),
        sesion(2, Et.SOLEDAD, hora=20),
        sesion(1, Et.SOLEDAD),
    ]
    assert not cumple_r2(dias, CONFIG)


def test_r2_solo_mira_los_ultimos_5_dias_con_platica():
    antiguos = [sesion(d, Et.SOLEDAD) for d in (9, 8, 7)]
    recientes = [sesion(d, Et.TRANQUILIDAD) for d in (5, 4, 3, 2, 1)]
    assert not cumple_r2(antiguos + recientes, CONFIG)


def test_r2_los_dias_sin_platica_no_ocupan_lugar_en_la_ventana():
    # Días con plática: 20, 15, 10, 5 y 1 → 3 de 5 con soledad, aunque estén separados.
    dias = [
        sesion(20, Et.SOLEDAD),
        sesion(15, Et.TRANQUILIDAD),
        sesion(10, Et.SOLEDAD),
        sesion(5, Et.TRANQUILIDAD),
        sesion(1, Et.SOLEDAD),
    ]
    assert cumple_r2(dias, CONFIG)


def test_con_la_semilla_luis_aun_no_cumple_r2():
    assert not cumple_r2(sesiones_semilla_luis(), CONFIG)


def test_escenario_2_luis_platica_hoy_de_soledad_y_se_cumple_r2_nivel_2():
    nueva = sesion(0, Et.SOLEDAD, C.ALTA, hora=9, minuto=5)
    disparos = evaluar_reglas(contexto_luis(), en(0.1), CONFIG, sesion_nueva=nueva)
    assert reglas(disparos) == [(Regla.R2, N.DOS)]
    assert disparos[0].sesion is nueva


# --- Una sola alerta abierta por persona -------------------------------------------------------


def test_la_primera_alerta_se_crea_y_se_notifica_a_la_persona_1_de_la_jerarquia():
    ctx = contexto_luis()
    nueva = sesion(0, Et.SOLEDAD, C.ALTA)
    resultado = aplicar_disparo(ctx, Disparo(Regla.R2, N.DOS, nueva), INICIO, CONFIG)
    a = resultado.alerta
    assert resultado.nueva
    assert (a.estado, a.regla, a.nivel) == (E.NOTIFICADA, Regla.R2, N.DOS)
    assert (a.responsable_id, a.posicion_cadena, a.inicio_responsable) == (ANA, 0, INICIO)
    assert [(e.de_estado, e.a_estado) for e in resultado.eventos] == [
        (None, E.NUEVA),
        (E.NUEVA, E.NOTIFICADA),
    ]
    assert nueva.regla_alerta == ReglaAlerta.R2
    assert a in ctx.alertas


def test_r4_sobre_una_r2_abierta_la_sube_a_nivel_3_y_reinicia_el_plazo():
    abierta = alerta_en(E.SIN_RESPUESTA, inicio=en(6))
    ctx = contexto_luis(alertas=[abierta])
    resultado = aplicar_disparo(ctx, Disparo(Regla.R4, N.TRES, None), en(7), CONFIG)
    assert not resultado.nueva and resultado.alerta is abierta
    assert (abierta.nivel, abierta.estado, abierta.responsable_id) == (N.TRES, E.SIN_RESPUESTA, MARCO)
    assert abierta.regla == Regla.R2  # la regla que la creó no cambia
    assert vence_en(abierta, CONFIG) == en(7.5)  # nivel 3, persona 2 → 30 min


def test_r1_sobre_una_r2_abierta_solo_agrega_evidencia():
    abierta = alerta(E.NOTIFICADA)
    ctx = contexto_luis(alertas=[abierta])
    platica = sesion(0, Et.INCONCLUSO, C.BAJA)
    resultado = aplicar_disparo(ctx, Disparo(Regla.R1, N.UNO, platica), en(1), CONFIG)
    assert (abierta.nivel, abierta.inicio_responsable) == (N.DOS, INICIO)
    assert [(e.de_estado, e.a_estado) for e in resultado.eventos] == [(E.NOTIFICADA, E.NOTIFICADA)]
    assert platica.regla_alerta == ReglaAlerta.R1


def test_nunca_hay_dos_alertas_abiertas_para_la_misma_persona():
    ctx = contexto_luis()
    aplicar_disparo(ctx, Disparo(Regla.R1, N.UNO, None), INICIO, CONFIG)
    aplicar_disparo(ctx, Disparo(Regla.R2, N.DOS, None), en(1), CONFIG)
    aplicar_disparo(ctx, Disparo(Regla.R4, N.TRES, None), en(2), CONFIG)
    abiertas = [a for a in ctx.alertas if a.estado in ABIERTOS]
    assert len(abiertas) == 1 and abiertas[0].nivel == N.TRES


def test_cerrada_la_alerta_una_regla_nueva_crea_otra():
    ctx = contexto_luis(alertas=[alerta(E.ATENDIDA)])
    resultado = aplicar_disparo(ctx, Disparo(Regla.R1, N.UNO, None), en(1), CONFIG)
    assert resultado.nueva and len(ctx.alertas) == 2


# --- Sin familiares aceptados (decisión del equipo, 2026-11-18) ------------------------------------


def contexto_sin_familiares(**kwargs):
    return contexto_luis(
        vinculos=[vinculo(ROBERTO, None, EstadoVinculo.SOLICITUD_PENDIENTE)], **kwargs
    )


def test_sin_familiares_una_alerta_de_nivel_3_va_directo_a_coordinacion():
    ctx = contexto_sin_familiares()
    resultado = aplicar_disparo(ctx, Disparo(Regla.R4, N.TRES, None), INICIO, CONFIG)
    a = resultado.alerta
    assert (a.estado, a.responsable_id, a.nivel) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, COORD, N.TRES)
    assert [(e.de_estado, e.a_estado) for e in resultado.eventos] == [
        (None, E.NUEVA),
        (E.NUEVA, E.NOTIFICADA),
        (E.NOTIFICADA, E.SIN_RESPUESTA),
        (E.SIN_RESPUESTA, E.PENDIENTE_SEGUIMIENTO_HUMANO),
    ]
    assert "Sin familiares" in resultado.eventos[-1].motivo
    assert vence_en(a, CONFIG) == en(1.5)


def test_sin_familiares_los_niveles_1_y_2_no_crean_alerta():
    ctx = contexto_sin_familiares()
    assert aplicar_disparo(ctx, Disparo(Regla.R1, N.UNO, None), INICIO, CONFIG) is None
    assert aplicar_disparo(ctx, Disparo(Regla.R2, N.DOS, None), INICIO, CONFIG) is None
    assert ctx.alertas == []


def test_sin_familiares_ni_consentimiento_de_escalamiento_no_se_crea_alerta():
    ctx = contexto_sin_familiares(escalamiento=False)
    assert aplicar_disparo(ctx, Disparo(Regla.R4, N.TRES, None), INICIO, CONFIG) is None


# --- R3: deja de usar la app ---------------------------------------------------------------------


def test_r3_dispara_a_los_3_dias_sin_platicar_con_nivel_1():
    disparo = evaluar_r3(contexto_luis(), ULTIMA_PLATICA_LUIS + timedelta(days=3), CONFIG)
    assert disparo == Disparo(Regla.R3, N.UNO, None)


def test_r3_no_dispara_antes_de_los_3_dias():
    ahora = ULTIMA_PLATICA_LUIS + timedelta(days=3) - timedelta(minutes=1)
    assert evaluar_r3(contexto_luis(), ahora, CONFIG) is None


def test_r3_respeta_la_pausa_estoy_de_viaje():
    ctx = contexto_luis(pausa_hasta=ULTIMA_PLATICA_LUIS + timedelta(days=5))
    assert evaluar_r3(ctx, ULTIMA_PLATICA_LUIS + timedelta(days=4), CONFIG) is None


def test_r3_no_dispara_si_ya_hay_una_alerta_abierta():
    ctx = contexto_luis(alertas=[alerta(E.NOTIFICADA)])
    assert evaluar_r3(ctx, ULTIMA_PLATICA_LUIS + timedelta(days=4), CONFIG) is None


def test_r3_no_se_repite_si_ya_aviso_desde_la_ultima_platica():
    aviso = ULTIMA_PLATICA_LUIS + timedelta(days=3)
    ctx = contexto_luis(
        alertas=[alerta(E.ATENDIDA, regla=Regla.R3, nivel=N.UNO, inicio=aviso, creada_en=aviso)]
    )
    assert evaluar_r3(ctx, ULTIMA_PLATICA_LUIS + timedelta(days=6), CONFIG) is None

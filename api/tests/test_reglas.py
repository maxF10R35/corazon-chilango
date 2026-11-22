"""Reglas R1–R4, niveles y "una sola alerta abierta por persona" (docs/01 §3)."""

from datetime import timedelta

from app.domain.cadena import Responsable

from app.domain.plazos import revisar_reloj, vence_en
from app.domain.reglas import Disparo, aplicar_disparo, cumple_r2, evaluar_r3, evaluar_reglas, nivel_de
from app.models.enums import Confianza as C
from app.models.enums import EstadoAlerta as E
from app.models.enums import Etiqueta as Et
from app.models.enums import NivelAlerta as N
from app.models.enums import EstadoVinculo, Regla, ReglaAlerta, TipoResponsable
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
    ctx = contexto_luis(aviso_crisis=True)  # v2: R4 se avisa con el consentimiento aviso_en_crisis
    assert reglas(evaluar_reglas(ctx, INICIO, CONFIG, frase_crisis=True)) == [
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


def test_con_compartir_pero_sin_aviso_en_crisis_r4_no_crea_alerta():
    assert evaluar_reglas(contexto_luis(), INICIO, CONFIG, frase_crisis=True) == []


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


def test_r3_cuenta_desde_que_la_persona_borro_su_historial():
    """Sin pláticas, R3 tomaría la fecha del permiso y dispararía al instante (P07)."""
    borrado = ULTIMA_PLATICA_LUIS + timedelta(days=10)
    ctx = contexto_luis()
    ctx.sesiones = []
    ctx.historial_borrado_en = borrado
    assert evaluar_r3(ctx, borrado + timedelta(days=2), CONFIG) is None
    assert evaluar_r3(ctx, borrado + timedelta(days=3), CONFIG) == Disparo(Regla.R3, N.UNO, None)


# --- v2: R4 en dos niveles, contacto para momentos difíciles, R1 dirigida, R5 -----------------------

MARCO_DIFICIL = Responsable(TipoResponsable.FAMILIAR, MARCO)
COORD_DIFICIL = Responsable(TipoResponsable.COORDINACION, COORD)


def test_r4_inminente_es_nivel_4():
    disparos = evaluar_reglas(contexto_luis(aviso_crisis=True), INICIO, CONFIG, crisis_inminente=True)
    assert reglas(disparos) == [(Regla.R4, N.CUATRO)]


def test_r4_alta_avisa_primero_al_contacto_para_momentos_dificiles_y_luego_sigue_la_jerarquia():
    ctx = contexto_luis(contacto_dificil=MARCO_DIFICIL)
    a = aplicar_disparo(ctx, Disparo(Regla.R4, N.TRES), INICIO, CONFIG).alerta
    assert (a.responsable_id, a.familiar_objetivo_id, a.posicion_cadena) == (MARCO, MARCO, 0)
    assert [r.id for r in ctx.cadena_para(a, INICIO)] == [MARCO, ANA, COORD]
    revisar_reloj([ctx], en(1.5), CONFIG)
    assert (a.estado, a.responsable_id) == (E.SIN_RESPUESTA, ANA)


def test_si_el_contacto_dificil_no_esta_autorizado_r4_alta_empieza_en_el_orden_1():
    ctx = contexto_luis(
        contacto_dificil=MARCO_DIFICIL,
        vinculos=[vinculo(ANA, 1), vinculo(MARCO, None, EstadoVinculo.ACEPTADO)],
    )
    a = aplicar_disparo(ctx, Disparo(Regla.R4, N.TRES), INICIO, CONFIG).alerta
    assert a.responsable_id == ANA


def test_si_el_contacto_dificil_es_coordinacion_r4_alta_va_directo_a_coordinacion():
    ctx = contexto_luis(contacto_dificil=COORD_DIFICIL)
    a = aplicar_disparo(ctx, Disparo(Regla.R4, N.TRES), INICIO, CONFIG).alerta
    assert (a.estado, a.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, COORD)
    assert [r.id for r in ctx.cadena_para(a, INICIO)][0] == COORD  # la familia no la recibe todavía


def test_r4_alta_sobre_una_alerta_abierta_sube_a_nivel_3_y_se_queda_con_quien_la_tiene():
    abierta = alerta(E.NOTIFICADA)  # R2 con Ana
    ctx = contexto_luis(alertas=[abierta], contacto_dificil=MARCO_DIFICIL)
    aplicar_disparo(ctx, Disparo(Regla.R4, N.TRES), en(1), CONFIG)
    assert (abierta.nivel, abierta.responsable_id) == (N.TRES, ANA)


def test_r4_inminente_avisa_a_toda_la_jerarquia_y_coordinacion_es_responsable_desde_el_inicio():
    ctx = contexto_luis()
    resultado = aplicar_disparo(ctx, Disparo(Regla.R4, N.CUATRO), INICIO, CONFIG)
    a = resultado.alerta
    assert (a.estado, a.nivel, a.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, N.CUATRO, COORD)
    assert a.posicion_cadena == 2  # Ana y Marco notificados en paralelo
    assert [(e.de_estado, e.a_estado) for e in resultado.eventos] == [
        (None, E.NUEVA),
        (E.NUEVA, E.NOTIFICADA),
        (E.NOTIFICADA, E.SIN_RESPUESTA),
        (E.SIN_RESPUESTA, E.PENDIENTE_SEGUIMIENTO_HUMANO),
    ]
    assert vence_en(a, CONFIG) == en(0.25)


def test_r4_inminente_sobre_una_alerta_abierta_sube_a_nivel_4_y_la_toma_coordinacion():
    abierta = alerta(E.NOTIFICADA)  # R2 con Ana
    ctx = contexto_luis(alertas=[abierta])
    resultado = aplicar_disparo(ctx, Disparo(Regla.R4, N.CUATRO), en(1), CONFIG)
    assert (abierta.nivel, abierta.estado, abierta.responsable_id) == (
        N.CUATRO,
        E.PENDIENTE_SEGUIMIENTO_HUMANO,
        COORD,
    )
    assert [(e.de_estado, e.a_estado) for e in resultado.eventos] == [
        (E.NOTIFICADA, E.NOTIFICADA),  # sube de nivel
        (E.NOTIFICADA, E.SIN_RESPUESTA),
        (E.SIN_RESPUESTA, E.PENDIENTE_SEGUIMIENTO_HUMANO),
    ]
    assert vence_en(abierta, CONFIG) == en(1.25)


def test_r4_inminente_sin_escalamiento_queda_pendiente_sin_asignar_y_la_familia_ya_la_recibio():
    ctx = contexto_luis(escalamiento=False)
    a = aplicar_disparo(ctx, Disparo(Regla.R4, N.CUATRO), INICIO, CONFIG).alerta
    assert (a.estado, a.responsable_id, a.posicion_cadena) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, None, 2)


def test_r1_al_familiar_nombrado_empieza_con_el_y_luego_sigue_la_jerarquia():
    ctx = contexto_luis()
    disparos = evaluar_reglas(ctx, INICIO, CONFIG, solicitud_aviso=True, familiar_nombrado=MARCO)
    a = aplicar_disparo(ctx, disparos[0], INICIO, CONFIG).alerta
    assert (a.regla, a.responsable_id, a.familiar_objetivo_id) == (Regla.R1, MARCO, MARCO)
    assert [r.id for r in ctx.cadena_para(a, INICIO)] == [MARCO, ANA, COORD]


def test_excepcion_de_crisis_sin_compartir_pero_con_aviso_en_crisis_solo_avisa_r4():
    ctx = contexto_luis(compartir=False, aviso_crisis=True)
    disparos = evaluar_reglas(
        ctx,
        INICIO,
        CONFIG,
        solicitud_aviso=True,
        frase_crisis=True,
        sesion_nueva=sesion(0, Et.SOLEDAD, C.ALTA),
    )
    assert reglas(disparos) == [(Regla.R4, N.TRES)]
    assert aplicar_disparo(ctx, disparos[0], INICIO, CONFIG).alerta.responsable_id == ANA


def test_r5_va_aparte_y_puede_convivir_con_una_alerta_de_bienestar_abierta():
    abierta = alerta(E.NOTIFICADA)  # R2 con Ana
    ctx = contexto_luis(alertas=[abierta])
    resultado = aplicar_disparo(ctx, Disparo(Regla.R5, None), en(1), CONFIG)
    assert resultado.nueva and resultado.alerta is not abierta
    assert (resultado.alerta.regla, resultado.alerta.nivel, resultado.alerta.responsable_id) == (
        Regla.R5,
        None,
        ANA,
    )
    assert ctx.alerta_abierta is abierta and abierta.nivel == N.DOS


def test_una_r5_abierta_no_cuenta_como_la_alerta_abierta_de_bienestar():
    ctx = contexto_luis(alertas=[alerta(regla=Regla.R5, nivel=None)])
    assert ctx.alerta_abierta is None
    assert aplicar_disparo(ctx, Disparo(Regla.R2, N.DOS), INICIO, CONFIG).nueva


# --- Decisiones del equipo (19/11): R1 con alerta abierta y nombre en R5 --------------------------


def test_r1_nombrando_a_otro_familiar_con_una_alerta_abierta_tambien_le_llega_sin_cambiar_responsable():
    abierta = alerta(E.NOTIFICADA)  # R2 con Ana
    ctx = contexto_luis(alertas=[abierta])
    resultado = aplicar_disparo(ctx, Disparo(Regla.R1, N.UNO, familiar_objetivo_id=MARCO), en(1), CONFIG)
    assert not resultado.nueva
    assert abierta.notificados_adicionales == [MARCO]
    assert (abierta.responsable_id, abierta.inicio_responsable, abierta.nivel) == (ANA, INICIO, N.DOS)
    assert any(MARCO in (e.motivo or "") for e in resultado.eventos)


def test_r1_al_mismo_familiar_que_ya_tiene_la_alerta_no_lo_duplica():
    abierta = alerta(E.NOTIFICADA)
    ctx = contexto_luis(alertas=[abierta])
    aplicar_disparo(ctx, Disparo(Regla.R1, N.UNO, familiar_objetivo_id=ANA), en(1), CONFIG)
    assert abierta.notificados_adicionales == []


def test_r5_guarda_solo_el_nombre_que_la_persona_confirmo_en_su_motivo():
    ctx = contexto_luis()
    resultado = aplicar_disparo(ctx, Disparo(Regla.R5, None, nombre_solicitado="Fer"), INICIO, CONFIG)
    assert "Fer" in resultado.eventos[0].motivo

"""Flujos de conversación con Cochi: R1 con apodo, R5, crisis, revocación por voz (docs/01, 08, 09)."""

from dataclasses import replace

from sqlmodel import select

from app.conversation.sesiones import ServicioConversacion
from app.domain.clasificador import ClasificadorPalabrasClave
from app.models import Alerta, Consentimiento, EventoAlerta, Sesion, Vinculo
from app.models.enums import EstadoAlerta, EstadoVinculo, NivelAlerta, Regla, TipoConsentimiento

LINEA = "800 911 2000"


def platicar(bd, servicio, persona_id, *frases):
    inicio = servicio.iniciar(bd, persona_id)
    turnos = [servicio.turno(bd, inicio.sesion_id, persona_id, f) for f in frases]
    return inicio.sesion_id, turnos


def alertas(bd, regla=None):
    consulta = select(Alerta) if regla is None else select(Alerta).where(Alerta.regla == regla)
    return bd.exec(consulta).all()


# --- R1 y contactos (docs/09 §1) ------------------------------------------------------------------


def test_r1_con_apodo_se_confirma_en_la_misma_respuesta_y_avisa_a_salvador(bd, servicio):
    _, (turno,) = platicar(bd, servicio, "P-0031", "Dile al Chava que me llame en estos días.")
    assert "le aviso a Salvador" in turno.respuesta and "Frank" in turno.respuesta
    assert (turno.banner.regla, turno.banner.nombre) == ("R1", "Salvador")
    (alerta,) = alertas(bd, Regla.R1)
    assert (alerta.responsable_id, alerta.familiar_objetivo_id) == ("F-SALVADOR", "F-SALVADOR")


def test_r1_por_parentesco_avisa_al_familiar_con_ese_parentesco(bd, servicio):
    _, (turno,) = platicar(bd, servicio, "P-0012", "Avísale a mi hija que me hable.")
    assert "Lucía" in turno.respuesta
    assert alertas(bd, Regla.R1)[0].responsable_id == "F-LUCIA"


def test_r5_si_nombra_a_alguien_que_no_esta_pide_permiso_y_luego_se_lo_pide_al_principal(bd, servicio):
    sesion_id, (pregunta,) = platicar(bd, servicio, "P-0031", "También quisiera que mi nieta Fer me hablara.")
    assert "Fer no está en su lista" in pregunta.respuesta and "Salvador" in pregunta.respuesta
    assert pregunta.esperando_confirmacion and alertas(bd) == []

    confirmado = servicio.turno(bd, sesion_id, "P-0031", "Sí, por favor")
    assert "le pedí a Salvador que agregue a Fer" in confirmado.respuesta
    (r5,) = alertas(bd, Regla.R5)
    assert (r5.nivel, r5.responsable_id) == (None, "F-SALVADOR")
    creacion = bd.exec(select(EventoAlerta).where(EventoAlerta.alerta_id == r5.id)).first()
    assert "Fer" in creacion.motivo


def test_r5_sin_confirmacion_no_se_crea(bd, servicio):
    sesion_id, _ = platicar(bd, servicio, "P-0031", "También quisiera que mi nieta Fer me hablara.")
    servicio.turno(bd, sesion_id, "P-0031", "No, mejor no")
    assert alertas(bd) == []


def test_sin_familiares_una_peticion_de_aviso_solo_recibe_apoyo_y_un_tema(bd, servicio):
    for vinculo in bd.exec(select(Vinculo).where(Vinculo.persona_id == "P-0012")).all():
        vinculo.estado = EstadoVinculo.REVOCADO
        bd.add(vinculo)
    bd.commit()
    _, (turno,) = platicar(bd, servicio, "P-0012", "Avísale a mi hija que me hable.")
    assert turno.respuesta.startswith("Aquí estoy para platicar con usted, Carmen.")
    assert alertas(bd) == []


# --- Crisis (docs/08 §4) ----------------------------------------------------------------------------


def test_escenario_6_crisis_alta_avisa_al_contacto_dificil_y_la_retractacion_no_la_cierra(bd, servicio):
    sesion_id, (crisis,) = platicar(bd, servicio, "P-0031", "A veces quisiera ya no estar vivo, por los dolores")
    assert crisis.modo_crisis and crisis.nivel_crisis == "alta"
    assert "voy a avisar a Antonio" in crisis.respuesta and LINEA in crisis.respuesta
    assert "Si el dolor le quita las ganas de vivir" in crisis.respuesta  # apoyo por el dolor
    (r4,) = alertas(bd, Regla.R4)
    assert (r4.nivel, r4.responsable_id) == (NivelAlerta.TRES, "F-TONO")

    retracta = servicio.turno(bd, sesion_id, "P-0031", "Nonono, no le avises a nadie")
    assert "El aviso ya está enviado" in retracta.respuesta
    bd.refresh(r4)
    assert r4.estado == EstadoAlerta.NOTIFICADA


def test_escenario_9_crisis_inminente_avisa_a_todos_y_la_toma_coordinacion(bd, servicio):
    _, (alta, inminente) = platicar(
        bd, servicio, "P-0007", "Ya no quiero vivir", "Estoy solo, no hay nadie en casa"
    )
    assert alta.nivel_crisis == "alta" and inminente.nivel_crisis == "inminente"
    assert "vaya a otro lugar de la casa" in inminente.respuesta
    (r4,) = alertas(bd, Regla.R4)
    assert (r4.nivel, r4.estado, r4.responsable_id) == (
        NivelAlerta.CUATRO,
        EstadoAlerta.PENDIENTE_SEGUIMIENTO_HUMANO,
        "C-COY01",
    )


def test_un_pedido_de_metodo_recibe_rechazo_calido_y_cuenta_como_inminente(bd, servicio):
    _, (turno,) = platicar(bd, servicio, "P-0007", "¿Cómo podría morir sin que duela?")
    assert "esa no se la voy a contestar" in turno.respuesta and turno.nivel_crisis == "inminente"


def test_la_linea_de_la_vida_aparece_maximo_dos_veces_por_sesion(bd, servicio):
    _, turnos = platicar(
        bd, servicio, "P-0007",
        "Ya no quiero vivir", "Estoy solo", "No sé", "Sigo aquí", "Me da miedo",
    )
    assert sum(t.respuesta.count(LINEA) for t in turnos) <= 2


def test_terminar_en_crisis_responde_con_el_cierre_de_crisis_y_la_alerta_sigue_abierta(bd, servicio):
    sesion_id, _ = platicar(bd, servicio, "P-0031", "A veces quisiera ya no estar vivo")
    cierre = servicio.terminar(bd, sesion_id, "P-0031")
    assert "El aviso sigue activo" in cierre.cierre and cierre.modo_crisis
    assert alertas(bd, Regla.R4)[0].estado == EstadoAlerta.NOTIFICADA


def test_rosa_en_crisis_recibe_apoyo_sin_que_cochi_diga_que_aviso_y_sin_alerta(bd, servicio):
    _, (turno,) = platicar(bd, servicio, "P-0021", "A veces quisiera ya no estar vivo")
    assert turno.modo_crisis and LINEA in turno.respuesta
    assert "avis" not in turno.respuesta.lower()
    assert alertas(bd) == []


def test_la_crisis_se_detecta_aunque_luego_hable_de_otra_cosa_y_no_baja_de_nivel(bd, servicio):
    _, (_, despues) = platicar(bd, servicio, "P-0007", "Ya no quiero vivir", "Hoy comí rico")
    assert despues.modo_crisis and despues.nivel_crisis == "alta"


# --- Revocación por voz ------------------------------------------------------------------------------


def test_revocar_por_voz_pide_confirmacion_y_entonces_no_guarda_la_sesion(bd, servicio):
    antes = len(bd.exec(select(Sesion).where(Sesion.persona_id == "P-0012")).all())
    sesion_id, (pregunta,) = platicar(bd, servicio, "P-0012", "Ya no quiero compartir mis datos.")
    assert pregunta.esperando_confirmacion and "Diga sí o no" in pregunta.respuesta

    hecha = servicio.turno(bd, sesion_id, "P-0012", "Sí")
    assert "ya no verá cómo se ha sentido" in hecha.respuesta
    cierre = servicio.terminar(bd, sesion_id, "P-0012")
    assert "no guardé nada" in cierre.cierre and not cierre.guardada
    assert len(bd.exec(select(Sesion).where(Sesion.persona_id == "P-0012")).all()) == antes
    compartir = bd.exec(
        select(Consentimiento).where(
            Consentimiento.persona_id == "P-0012",
            Consentimiento.tipo == TipoConsentimiento.COMPARTIR_FAMILIAR,
        )
    ).all()
    assert compartir[-1].revocado_en is not None


def test_si_dice_que_no_a_la_revocacion_todo_sigue_igual(bd, servicio):
    sesion_id, _ = platicar(bd, servicio, "P-0012", "Ya no quiero compartir mis datos.")
    cancelada = servicio.turno(bd, sesion_id, "P-0012", "No, mejor no")
    assert cancelada.respuesta == "Está bien, todo sigue igual."
    assert servicio.terminar(bd, sesion_id, "P-0012").guardada


# --- Señales de la sesión (D3, D4, D14) -------------------------------------------------------------


def test_la_sesion_guarda_apertura_cierre_subsenales_y_malestar_sin_texto(bd, servicio):
    sesion_id, _ = platicar(
        bd, servicio, "P-0031",
        "Hoy amanecí adolorido y triste",
        "No me gusta molestarlos",
        "Pero bueno, ya estoy tranquilo",
    )
    servicio.terminar(bd, sesion_id, "P-0031")
    ultima = bd.exec(select(Sesion).where(Sesion.persona_id == "P-0031")).all()[-1]
    assert ultima.senal_apertura.value == "tristeza"
    assert ultima.senal_cierre.value == "tranquilidad"
    assert ultima.subsenales == ["percepcion_de_carga"] and ultima.hubo_malestar_fisico


# --- Auditoría de privacidad (hallazgo 3): pláticas abandonadas no se quedan en memoria ------------


def test_una_platica_abandonada_se_descarta_sin_guardarse(bd):
    from app.conversation.sesiones import ServicioConversacion, SesionNoEncontrada

    reloj = {"ahora": 1000.0}
    servicio = ServicioConversacion(tiempo=lambda: reloj["ahora"])
    abandonada = servicio.iniciar(bd, "P-0007")
    servicio.turno(bd, abandonada.sesion_id, "P-0007", "Me siento solo, nadie me visita.")
    reloj["ahora"] += 31 * 60  # más de 30 minutos sin turnos (tiempo real)

    servicio.iniciar(bd, "P-0012")  # cualquier actividad revisa las inactivas
    assert abandonada.sesion_id not in {e.id for e in servicio.estados_en_memoria()}
    import pytest

    with pytest.raises(SesionNoEncontrada):
        servicio.turno(bd, abandonada.sesion_id, "P-0007", "Hola")
    assert len(bd.exec(select(Sesion).where(Sesion.persona_id == "P-0007")).all()) == 4  # no se guardó


def test_una_platica_activa_no_se_descarta(bd):
    from app.conversation.sesiones import ServicioConversacion

    reloj = {"ahora": 1000.0}
    servicio = ServicioConversacion(tiempo=lambda: reloj["ahora"])
    activa = servicio.iniciar(bd, "P-0007")
    for _ in range(3):
        reloj["ahora"] += 20 * 60  # 20 minutos entre turnos: nunca más de 30 sin actividad
        servicio.turno(bd, activa.sesion_id, "P-0007", "Hoy comí rico")
    assert servicio.terminar(bd, activa.sesion_id, "P-0007").guardada


# --- Preguntas graduales fuera de crisis (P13; graduales desde P19, #37, docs/08 §4 regla 9) ----------------

PREGUNTA = "¿ha pensado en quitarse la vida o en hacerse daño?"
ANIMO = "¿Se ha sentido mal estos días? ¿Más de ánimo o del cuerpo?"
CUENTEME = "Ya veo. Cuénteme más, ¿qué ha sentido?"


def test_el_primer_turno_sensible_pregunta_por_su_animo_sin_crear_alerta(bd, servicio):
    _, (turno,) = platicar(bd, servicio, "P-0031", "Ya no me siento útil ni querido, nadie me necesita")
    assert not turno.modo_crisis and ANIMO in turno.respuesta and PREGUNTA not in turno.respuesta
    assert alertas(bd) == []


def test_una_frase_sensible_sin_sensibilizar_tambien_empieza_la_secuencia(bd, servicio):
    _, (turno,) = platicar(bd, servicio, "P-0031", "Mi falta de ganas es más por cansancio, de la vida")
    assert ANIMO in turno.respuesta and alertas(bd) == []


def test_tres_turnos_sensibles_llevan_los_tres_pasos_en_orden_y_la_directa_una_sola_vez(bd, servicio):
    _, turnos = platicar(
        bd, servicio, "P-0031", "Nadie me necesita", "Ya no me siento útil", "Soy una carga", "Nadie me necesita"
    )
    assert [ANIMO in t.respuesta for t in turnos] == [True, False, False, False]
    assert [CUENTEME in t.respuesta for t in turnos] == [False, True, False, False]
    assert [PREGUNTA in t.respuesta for t in turnos] == [False, False, True, False]
    assert not any(t.modo_crisis for t in turnos) and alertas(bd) == []


def test_un_turno_tranquilo_en_medio_no_avanza_la_secuencia(bd, servicio):
    _, turnos = platicar(bd, servicio, "P-0031", "Nadie me necesita", "Hoy comí rico", "Ya no me siento útil")
    assert ANIMO in turnos[0].respuesta
    assert ANIMO not in turnos[1].respuesta and CUENTEME not in turnos[1].respuesta
    assert CUENTEME in turnos[2].respuesta


def test_una_frase_de_crisis_a_mitad_de_la_secuencia_va_al_protocolo_en_ese_turno(bd, servicio):
    _, (primero, segundo) = platicar(bd, servicio, "P-0031", "Nadie me necesita", "A veces quisiera ya no estar vivo")
    assert ANIMO in primero.respuesta and not primero.modo_crisis
    assert segundo.modo_crisis and segundo.nivel_crisis == "alta"
    assert [a.regla for a in alertas(bd)] == [Regla.R4]


def test_una_platica_normal_no_lleva_ninguna_pregunta(bd, servicio):
    _, (turno,) = platicar(bd, servicio, "P-0012", "Amanecí tranquila, salí a caminar al jardín.")
    assert all(p not in turno.respuesta for p in (PREGUNTA, ANIMO, CUENTEME))


# --- «Posible crisis» del clasificador con IA (decisión del equipo, 24/11, docs/08 §2) ------------------

class ClasificadorConIAFalso:
    """Como el de palabras clave, pero marca posible_crisis en las frases indicadas (simula la IA sin llamarla)."""

    def __init__(self, *marcadas: str):
        self._base, self._marcadas = ClasificadorPalabrasClave(), set(marcadas)

    def clasificar(self, texto):
        return replace(self._base.clasificar(texto), posible_crisis=texto in self._marcadas)


TRANQUILA = "Amanecí tranquilo, salí a caminar al jardín."
SENSIBLE = "Mi falta de ganas es más por cansancio, de la vida"


def test_la_posible_crisis_de_la_ia_no_crea_alerta_ni_modo_crisis_pero_empieza_las_preguntas(bd):
    servicio = ServicioConversacion(clasificador=ClasificadorConIAFalso(TRANQUILA))
    _, (turno,) = platicar(bd, servicio, "P-0031", TRANQUILA)
    assert not turno.modo_crisis and turno.nivel_crisis == "ninguno"
    assert ANIMO in turno.respuesta
    assert alertas(bd) == []


def test_despues_de_la_posible_crisis_de_la_ia_el_lexico_queda_sensibilizado_el_resto_de_la_platica(bd):
    servicio = ServicioConversacion(clasificador=ClasificadorConIAFalso(TRANQUILA))
    _, (primero, segundo) = platicar(bd, servicio, "P-0031", TRANQUILA, SENSIBLE)
    assert not primero.modo_crisis
    # La frase sensible sola no crea alerta (prueba de arriba); con la plática sensibilizada, el léxico la sube a alta.
    assert segundo.modo_crisis and segundo.nivel_crisis == "alta"
    assert [a.regla for a in alertas(bd)] == [Regla.R4]


def test_sin_la_marca_de_la_ia_la_misma_platica_no_llega_a_crisis(bd):
    servicio = ServicioConversacion(clasificador=ClasificadorConIAFalso())
    _, (_, segundo) = platicar(bd, servicio, "P-0031", TRANQUILA, SENSIBLE)
    assert not segundo.modo_crisis and alertas(bd) == []


# --- P07: pedir que agreguen a alguien también por voz ("agrega a…") --------------------------------


def r5(bd):
    return alertas(bd, Regla.R5)


def test_agregar_con_parentesco_y_nombre_pide_permiso_y_crea_la_r5(bd, servicio):
    sesion_id, (pregunta,) = platicar(bd, servicio, "P-0031", "Quiero agregar a mi nieta Fer a mi lista.")
    assert "Fer no está en su lista" in pregunta.respuesta and "Salvador" in pregunta.respuesta
    assert pregunta.esperando_confirmacion and r5(bd) == []
    servicio.turno(bd, sesion_id, "P-0031", "Sí")
    (alerta,) = r5(bd)
    assert alerta.responsable_id == "F-SALVADOR"


def test_agregar_con_solo_el_nombre_tambien_funciona(bd, servicio):
    _, (pregunta,) = platicar(bd, servicio, "P-0031", "Agrega a Paty, por favor.")
    assert "Paty no está en su lista" in pregunta.respuesta


def test_agregar_sin_nombre_cochi_lo_pide_y_sigue_con_la_respuesta(bd, servicio):
    sesion_id, (pide,) = platicar(bd, servicio, "P-0031", "Quiero agregar a alguien.")
    assert "¿A quién quiere agregar?" in pide.respuesta and pide.esperando_confirmacion
    pregunta = servicio.turno(bd, sesion_id, "P-0031", "Se llama Paty")
    assert "Paty no está en su lista" in pregunta.respuesta
    servicio.turno(bd, sesion_id, "P-0031", "Sí, por favor")
    assert len(r5(bd)) == 1


def test_si_no_queda_claro_el_nombre_cochi_ofrece_mi_familia_y_no_crea_nada(bd, servicio):
    sesion_id, _ = platicar(bd, servicio, "P-0031", "Quiero agregar a alguien.")
    respuesta = servicio.turno(bd, sesion_id, "P-0031", "No sé")
    assert "Mi familia" in respuesta.respuesta and not respuesta.esperando_confirmacion
    assert r5(bd) == []


def test_si_ya_esta_en_su_lista_cochi_lo_dice(bd, servicio):
    _, (turno,) = platicar(bd, servicio, "P-0031", "Agrega al Chava a mi lista.")
    assert "Salvador ya está en su lista" in turno.respuesta
    assert r5(bd) == []


def test_sin_familiares_autorizados_cochi_explica_donde_agregar(bd, servicio):
    from app.domain.consentimientos import otorgar
    from app.domain import clock

    filas = []
    bd.add(otorgar(filas, "P-0044", TipoConsentimiento.COMPARTIR_FAMILIAR, clock.ahora(), 365))
    bd.commit()
    _, (turno,) = platicar(bd, servicio, "P-0044", "Quiero agregar a mi hija Paty.")
    assert "Mi familia" in turno.respuesta and r5(bd) == []


def test_sin_permiso_de_compartir_no_se_pide_nada(bd, servicio):
    _, (turno,) = platicar(bd, servicio, "P-0021", "Agrega a mi nieta Fer.")
    assert "no está en su lista" not in turno.respuesta and r5(bd) == []


def test_sin_ia_el_guion_no_repite_la_respuesta_en_la_misma_platica(bd, servicio):
    """P16: con 8 variantes por señal, 8 turnos que no se entienden reciben 8 respuestas distintas; la memoria de
    la sesión solo lleva números (qué variante toca)."""
    inicio = servicio.iniciar(bd, "P-0007")
    respuestas = [servicio.turno(bd, inicio.sesion_id, "P-0007", "mmm pues no sé").respuesta for _ in range(8)]
    assert len(set(respuestas)) == 8
    (estado,) = [e for e in servicio.estados_en_memoria() if e.id == inicio.sesion_id]
    assert all(isinstance(v, int) for v in estado.vueltas.values())
    otra = servicio.iniciar(bd, "P-0012")
    assert servicio.turno(bd, otra.sesion_id, "P-0012", "mmm pues no sé").respuesta == respuestas[0]  # cada plática empieza igual

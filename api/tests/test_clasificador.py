"""Clasificador experimental por palabras clave con reglas de contexto (docs/08 §3) e intenciones."""

from dataclasses import fields

import pytest

from app.domain.clasificador import (
    ClasificadorLLM,
    ClasificadorPalabrasClave,
    Intencion,
    ResultadoTurno,
    Tema,
)
from app.domain.intenciones import es_confirmacion
from app.models.enums import Confianza as C
from app.models.enums import Etiqueta as Et
from app.models.enums import Subsenal

clasificar = ClasificadorPalabrasClave().clasificar


# --- Frases del guion de la demo ----------------------------------------------------------------


def test_escenario_1_carmen_amanecio_tranquila():
    r = clasificar("Amanecí tranquila, salí a caminar al jardín.")
    assert (r.senal, r.confianza) == (Et.TRANQUILIDAD, C.MEDIA)


def test_escenario_2_luis_se_siente_solo():
    assert clasificar("Me siento solo, nadie me visita.").senal == Et.SOLEDAD
    assert clasificar("Me siento solo, nadie me visita.").confianza == C.ALTA


def test_un_recuerdo_es_nostalgia():
    assert clasificar("Me acordé de cuando bailaba con mi esposo.").senal == Et.NOSTALGIA


def test_una_peticion_sin_emocion_es_inconclusa_con_confianza_baja():
    r = clasificar("Avísale a mi hija que me hable.")
    assert (r.senal, r.confianza, r.intencion) == (Et.INCONCLUSO, C.BAJA, Intencion.R1_SOLICITUD_AVISO)


def test_la_version_del_clasificador_sale_de_la_configuracion():
    assert clasificar("Hola").version == "demo-reglas-0.2"


# --- Reglas de contexto ---------------------------------------------------------------------------


def test_lo_que_sigue_a_pero_pesa_el_doble():
    r = clasificar("Hoy amanecí bastante adolorido, pero todo bien gracias a dios")
    assert (r.senal, r.confianza) == (Et.TRANQUILIDAD, C.ALTA)
    assert Tema.MALESTAR_FISICO in r.temas


def test_con_pero_gana_lo_de_despues_aunque_antes_hubiera_otra_senal():
    assert clasificar("Estaba contento, pero ahora estoy triste").senal == Et.TRISTEZA


def test_la_negacion_anula_la_palabra_clave_cercana():
    assert clasificar("No me siento solo, mis hijos vienen seguido").senal != Et.SOLEDAD


def test_las_claves_que_ya_incluyen_la_negacion_si_cuentan():
    r = clasificar("Hoy no me siento bien, no pude dormir y me faltan las ganas")
    assert (r.senal, r.confianza) == (Et.TRISTEZA, C.ALTA)
    assert Tema.MALESTAR_FISICO in r.temas


def test_inquieto_de_doble_sentido_no_es_inquietud():
    r = clasificar(
        "Uuuy si le dijera que no me gusta hacer, soy una persona muy inquieta, son los dolores los "
        "que me impiden andar de travieso, podría llamar a mis compadres o a mis hijos, los extraño"
    )
    assert r.senal != Et.INQUIETUD
    assert r.intencion == Intencion.PLAN_CONTACTO_PROPIO


def test_sentirse_inquieto_por_algo_si_es_inquietud():
    assert clasificar("Ando inquieto por los estudios de mi rodilla").senal == Et.INQUIETUD


def test_los_verbos_de_rutina_no_son_emocion():
    assert clasificar("La rutina de siempre: comer, lavar y descansar").senal == Et.INCONCLUSO


def test_tambien_no_cuenta_como_bien():
    assert clasificar("Yo también fui al mercado").senal == Et.INCONCLUSO


def test_los_chilanguismos_se_leen_por_su_sentido():
    assert clasificar("Ando bajoneado pero aquí en la lucha").senal == Et.TRISTEZA
    assert clasificar("Esa canción me late").senal == Et.ALEGRIA
    assert clasificar("Está cañón el tráfico").senal == Et.INCONCLUSO


def test_la_fe_sola_es_tranquilidad_de_baja_intensidad():
    r = clasificar("Gracias a Dios")
    assert (r.senal, r.confianza) == (Et.TRANQUILIDAD, C.BAJA)


def test_si_la_persona_atribuye_el_animo_al_dolor_la_tristeza_baja_un_nivel():
    r = clasificar("Ando desanimado y triste, pero es por el dolor")
    assert r.senal == Et.TRISTEZA and r.confianza == C.MEDIA  # sin la atribución sería alta


def test_la_percepcion_de_carga_es_subsenal_y_cuenta_como_soledad_media():
    r = clasificar("Mi familia está ocupada, no me gusta molestarlos")
    assert Subsenal.PERCEPCION_DE_CARGA in r.subsenales
    assert (r.senal, r.confianza) == (Et.SOLEDAD, C.MEDIA)


def test_un_empate_entre_senales_es_confianza_baja_con_la_ultima_mencionada():
    assert clasificar("Estoy feliz y triste").confianza == C.BAJA
    assert clasificar("Estoy feliz y triste").senal == Et.TRISTEZA


# --- Intenciones ----------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "texto, intencion",
    [
        ("Dile al Chava que me hable, ¿sí?", Intencion.R1_SOLICITUD_AVISO),
        ("Nonono, no le avises a nadie", Intencion.RECHAZO_AVISO),
        ("Ya no quiero compartir mis datos.", Intencion.REVOCAR),
        ("Recuérdame la pastilla de la noche", Intencion.RECORDATORIO),
        ("¿Hay alguna actividad que me recomiendes?", Intencion.PEDIR_RECOMENDACION),
        ("Hasta luego, Cochi.", Intencion.CIERRE),
        ("Salvador vino ayer y comimos rico", Intencion.PLATICAR),
    ],
)
def test_intencion_del_turno(texto, intencion):
    assert clasificar(texto).intencion == intencion


@pytest.mark.parametrize(
    "texto, esperado",
    [("Sí, por favor", True), ("Ándale", True), ("Nonono", False), ("Mejor no", False), ("Siempre voy", None)],
)
def test_confirmacion_si_no_por_palabra_completa(texto, esperado):
    assert es_confirmacion(texto) is esperado


# --- Privacidad e interfaz -------------------------------------------------------------------------


def test_el_resultado_del_turno_no_guarda_texto():
    nombres = {f.name for f in fields(ResultadoTurno)}
    assert nombres == {"senal", "confianza", "subsenales", "temas", "intencion", "posible_crisis", "version"}


def test_el_clasificador_por_palabras_nunca_marca_posible_crisis():
    assert clasificar("A veces quisiera ya no estar vivo").posible_crisis is False


def test_el_clasificador_con_ia_queda_preparado_pero_sin_implementar():
    with pytest.raises(NotImplementedError):
        ClasificadorLLM().clasificar("Hola")

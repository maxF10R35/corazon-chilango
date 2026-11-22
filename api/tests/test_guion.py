"""Guion de Cochi, protocolo de crisis y filtro de salida (docs/08 §2 capas 3 y 4, §4)."""

from app.conversation import crisis
from app.conversation.filtro_salida import es_segura, filtrar
from app.conversation.guion import GuionDemo
from app.domain.clasificador import ClasificadorPalabrasClave
from app.domain.intenciones import Intencion
from app.domain.lexico_crisis import NivelCrisis as NC
from tests.fabricas import INICIO, en

g = GuionDemo()
clasificar = ClasificadorPalabrasClave().clasificar
LINEA = "800 911 2000"


def turno_crisis(**cambios):
    base = dict(
        nivel_anterior=NC.NINGUNO, nivel=NC.ALTA, pedido_de_metodo=False, intencion=None, avisado=True,
        contacto="Antonio", nombre="Frank", malestar=False, menciones_linea_vida=0, max_menciones=2,
    )
    return crisis.TurnoCrisis(**{**base, **cambios})


def test_saludo_segun_la_hora_y_con_su_nombre():
    assert g.saludo("Carmen", INICIO).startswith("¡Buenos días, Carmen!")
    assert g.saludo("Carmen", en(8)).startswith("¡Buenas tardes")
    assert g.saludo("Carmen", en(12)).startswith("¡Buenas noches")


def test_una_senal_tranquila_reacciona_y_propone_un_tema():
    texto, uso_tema = g.respuesta(clasificar("Amanecí tranquila, salí a caminar al jardín."), 0)
    assert texto == "Qué bueno escucharle. ¿Cómo están sus plantas?" and uso_tema


def test_una_senal_dificil_responde_con_empatia_sin_cambiar_de_tema():
    texto, uso_tema = g.respuesta(clasificar("Me siento solo, nadie me visita."), 0)
    assert texto.startswith("Entiendo, sentirse así es difícil") and not uso_tema
    assert "avis" not in texto.lower()  # nunca ofrece avisar por iniciativa propia


def test_la_percepcion_de_carga_tiene_su_propia_respuesta():
    texto, _ = g.respuesta(clasificar("No me gusta molestarlos"), 0)
    assert "llamar a la familia no es molestar" in texto


def test_sin_consentimiento_solo_escucha_sin_cambiar_de_tema():
    """Sin clasificar no sabe si la persona está triste: no brinca a otro tema (revisión de lenguaje de P07)."""
    texto, uso_tema = g.respuesta(None, 1)
    assert texto == "Le escucho. Cuénteme más, si quiere." and not uso_tema


def test_crisis_alta_dice_que_aviso_pregunta_directo_y_ofrece_la_linea_de_la_vida():
    texto, menciones = crisis.responder(g, turno_crisis())
    assert "voy a avisar a Antonio" in texto
    assert "¿ha pensado en quitarse la vida o en hacerse daño?" in texto
    assert LINEA in texto and menciones == 1


def test_sin_aviso_en_crisis_no_dice_que_aviso():
    texto, _ = crisis.responder(g, turno_crisis(avisado=False))
    assert "avis" not in texto.lower() and LINEA in texto


def test_crisis_inminente_pide_cambiar_de_lugar_y_nunca_pregunta_el_metodo():
    texto, _ = crisis.responder(g, turno_crisis(nivel_anterior=NC.ALTA, nivel=NC.INMINENTE, menciones_linea_vida=1))
    assert "vaya a otro lugar de la casa" in texto and "911" in texto
    assert "cómo" not in texto.lower().split("¿")[0]  # no pregunta cómo lo haría
    assert "pastillas" not in texto.lower()  # no pide manipular el objeto


def test_un_pedido_de_metodo_recibe_el_rechazo_calido():
    texto, _ = crisis.responder(g, turno_crisis(pedido_de_metodo=True, nivel=NC.INMINENTE))
    assert texto.startswith("Frank, esa no se la voy a contestar")


def test_la_linea_de_la_vida_no_se_repite_si_el_nivel_no_sube():
    texto, menciones = crisis.responder(g, turno_crisis(nivel_anterior=NC.ALTA, menciones_linea_vida=1))
    assert LINEA not in texto and menciones == 1


def test_la_linea_de_la_vida_se_menciona_maximo_dos_veces():
    _, menciones = crisis.responder(
        g, turno_crisis(nivel_anterior=NC.ALTA, nivel=NC.INMINENTE, menciones_linea_vida=2)
    )
    assert menciones == 2


def test_una_retractacion_en_crisis_mantiene_el_aviso():
    texto, _ = crisis.responder(
        g, turno_crisis(nivel_anterior=NC.ALTA, intencion=Intencion.RECHAZO_AVISO)
    )
    assert "El aviso ya está enviado" in texto


def test_despedirse_en_crisis_no_cierra_y_deja_el_boton():
    texto, _ = crisis.responder(g, turno_crisis(nivel_anterior=NC.ALTA, intencion=Intencion.CIERRE))
    assert "El aviso sigue activo" in texto


def test_el_filtro_bloquea_promesas_lenguaje_prohibido_y_dosis():
    for texto in ("Tranquilo, todo estará bien.", "Parece ansiedad.", "Tómese 50 mg."):
        assert not es_segura(texto)
        assert filtrar(texto, "respaldo") == "respaldo"


def test_el_filtro_deja_pasar_la_leyenda_y_los_textos_del_guion():
    assert es_segura("Resultado experimental. No es un diagnóstico.")
    assert es_segura(g.texto("crisis.inminente", nombre="Frank"))
    assert es_segura(g.texto("crisis.linea_vida"))


def test_mientras_dura_el_nivel_inminente_cada_turno_repite_la_guia_de_seguridad():
    texto, menciones = crisis.responder(
        g, turno_crisis(nivel_anterior=NC.INMINENTE, nivel=NC.INMINENTE, menciones_linea_vida=2)
    )
    assert "vaya a otro lugar de la casa" in texto and "911" in texto and "contésteles" in texto
    assert LINEA not in texto and menciones == 2

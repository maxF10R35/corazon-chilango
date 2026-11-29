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


def test_en_inminente_la_guia_de_seguridad_vuelve_cuando_el_lexico_detecta_crisis():
    # P22 (docs/08 §4 regla 8): con una nueva frase de crisis en el turno, la guía completa otra vez.
    texto, menciones = crisis.responder(
        g, turno_crisis(nivel_anterior=NC.INMINENTE, nivel=NC.INMINENTE, menciones_linea_vida=2, detectado=True)
    )
    assert "vaya a otro lugar de la casa" in texto and "911" in texto and "contésteles" in texto
    assert LINEA not in texto and menciones == 2


def test_en_inminente_sin_frase_de_crisis_va_una_frase_de_acompanamiento():
    # P22 (docs/08 §4 regla 10): sin detección, la siguiente frase aprobada, sin repetir la guía.
    vueltas: dict[str, int] = {}
    textos = [
        crisis.responder(g, turno_crisis(nivel_anterior=NC.INMINENTE, nivel=NC.INMINENTE, menciones_linea_vida=2, vueltas=vueltas))[0]
        for _ in range(2)
    ]
    assert textos[0] != textos[1] and all("vaya a otro lugar de la casa" not in t for t in textos)


# --- Variedad (P16, decisión del equipo del 26/11) ---------------------------------------------------------------

import json  # noqa: E402
import re  # noqa: E402

from app.archivos_semilla import leer_json_semilla  # noqa: E402
from app.conversation.guion import TRANQUILAS  # noqa: E402
from app.models.enums import Etiqueta  # noqa: E402

GUION = leer_json_semilla("conversacion_guion.json")
CON_VARIANTES = {
    **{f"respuestas_por_senal.{k}": v for k, v in GUION["respuestas_por_senal"].items()},
    "respaldo": GUION["respaldo"],
    "sin_consentimiento_reaccion": GUION["sin_consentimiento_reaccion"],
}
TUTEO = re.compile(r"\b(tú|te|ti|tu|tus|cuéntame|dime|platícame|quieres|puedes|estás|tienes|sientes)\b", re.I)
OFRECE_AVISAR = re.compile(r"(quiere|le gustaría) que (le )?(avise|diga|llame)|le aviso a", re.I)


def test_cada_senal_el_respaldo_y_sin_consentimiento_tienen_8_variantes_distintas():
    for clave, lista in CON_VARIANTES.items():
        assert len(lista) == 8, clave
        assert len(set(lista)) == 8, clave


def test_las_variantes_pasan_el_filtro_hablan_de_usted_y_no_ofrecen_avisar():
    for clave, lista in CON_VARIANTES.items():
        for frase in lista:
            assert es_segura(frase), (clave, frase)
            assert not TUTEO.search(frase), (clave, frase)
            assert not OFRECE_AVISAR.search(frase), (clave, frase)  # regla 5c
            assert len(frase) <= 110, (clave, frase)  # frases cortas: se escuchan por voz


def test_las_senales_tranquilas_tienen_reaccion_antes_de_la_pregunta():
    """El guion usa la reacción y agrega un tema del banco: cada variante necesita texto antes de «¿»."""
    for senal in TRANQUILAS:
        for frase in GUION["respuestas_por_senal"][senal.value.replace("í", "i")]:
            assert frase.split("¿")[0].strip(), frase


def test_en_una_platica_no_se_repite_una_frase_hasta_usar_las_8():
    vueltas: dict[str, int] = {}
    dichas = [g.variante("respuestas_por_senal.inconcluso", vueltas) for _ in range(9)]
    assert len(set(dichas[:8])) == 8
    assert dichas[8] == dichas[0]  # después de la octava vuelve a empezar
    assert vueltas == {"respuestas_por_senal.inconcluso": 9}


def test_la_primera_variante_es_la_de_siempre_y_texto_devuelve_la_primera():
    assert g.texto("respaldo") == "Le escucho. ¿Me cuenta un poco más?"
    assert g.variante("respaldo", {}) == "Le escucho. ¿Me cuenta un poco más?"


def test_cada_categoria_lleva_su_propia_cuenta():
    vueltas: dict[str, int] = {}
    inconclusa = clasificar("mmm pues no sé")
    primera, _ = g.respuesta(inconclusa, 0, vueltas)
    segunda, _ = g.respuesta(inconclusa, 0, vueltas)
    assert primera != segunda
    sin_consentimiento, _ = g.respuesta(None, 0, vueltas)
    assert sin_consentimiento == GUION["sin_consentimiento_reaccion"][0]

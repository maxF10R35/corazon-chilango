"""Cochi y el clasificador con IA (P16, docs/08 §2), con un cliente falso de Claude: sin costo y sin red.

La IA conversa; las reglas deciden. Se prueba que lo enviado vaya seudonimizado, que la memoria de la plática sea de
⚙ 6 turnos y se borre al terminar, que cualquier falla regrese al guion, y que la IA nunca dispare una acción.
"""

import logging
from types import SimpleNamespace

import pytest

from app.conversation.guion import GuionDemo
from app.conversation.ia import Clasificacion, ContabilidadIA, MotorIA
from app.conversation.sesiones import ServicioConversacion
from app.domain.texto import normalizar
from app.models import Alerta
from app.models.enums import Confianza, Etiqueta
from sqlmodel import select

from .test_privacidad import volcado_de_la_base

FRANK = "P-0031"
ROSA = "P-0021"  # sin consentimiento vigente
GUION = GuionDemo()
RESPUESTA = "Qué gusto, [PERSONA]. ¿Qué comieron [FAMILIAR_1] y usted?"


def uso(entrada=1200, salida=60):
    return SimpleNamespace(input_tokens=entrada, output_tokens=salida, cache_creation_input_tokens=0, cache_read_input_tokens=0)


def clasificacion(**cambios) -> Clasificacion:
    base = dict(
        senal="tranquilidad", confianza="media", subsenales=[], temas=[], intencion="platicar",
        familiar_mencionado=None, evidencia="comí rico", posible_crisis=False,
    )
    return Clasificacion(**{**base, **cambios})


class ClienteFalso:
    """Imita `anthropic.Anthropic().messages`: recuerda lo que se le envió y responde lo que la prueba decida."""

    def __init__(self):
        self.messages = self
        self.creadas: list[dict] = []
        self.parseadas: list[dict] = []
        self.respuesta = RESPUESTA
        self.clasificacion = clasificacion()
        self.error: Exception | None = None

    def create(self, **datos):
        self.creadas.append(datos)
        if self.error:
            raise self.error
        return SimpleNamespace(content=[SimpleNamespace(type="text", text=self.respuesta)], usage=uso(), stop_reason="end_turn")

    def parse(self, **datos):
        self.parseadas.append(datos)
        if self.error:
            raise self.error
        return SimpleNamespace(parsed_output=self.clasificacion, usage=uso(800, 120), stop_reason="end_turn")


class APITimeoutError(Exception):  # el nombre imita el error del SDK
    pass


@pytest.fixture
def claude():
    return ClienteFalso()


@pytest.fixture
def con_ia(claude):
    return ServicioConversacion(ia=MotorIA(cliente=claude, activa=True, contabilidad=ContabilidadIA()))


def platicar(servicio, bd, persona, *frases):
    inicio = servicio.iniciar(bd, persona)
    respuestas = [servicio.turno(bd, inicio.sesion_id, persona, f) for f in frases]
    return inicio.sesion_id, respuestas


def enviado(claude) -> str:
    """Todo lo que salió hacia Claude, en un solo texto."""
    partes = []
    for datos in claude.creadas:
        partes.append(datos["system"])
        partes += [m["content"] for m in datos["messages"]]
    partes += [d["messages"][0]["content"] for d in claude.parseadas]
    return "\n".join(partes)


# --- Apagada ---------------------------------------------------------------------------------------------------------


def test_apagada_por_omision_contesta_el_guion_y_no_llama_a_claude(bd, claude):
    servicio = ServicioConversacion(ia=MotorIA(cliente=claude, activa=False))
    _, (r,) = platicar(servicio, bd, FRANK, "Hoy comí rico con Chava")
    assert claude.creadas == [] and claude.parseadas == []
    assert r.respuesta and "Qué gusto, Frank" not in r.respuesta  # contestó el guion


def test_sin_clave_no_llama_y_lo_cuenta(bd, monkeypatch):
    motor = MotorIA(cliente=None, activa=True)
    servicio = ServicioConversacion(ia=motor)
    platicar(servicio, bd, FRANK, "Hoy comí rico")
    assert motor.contabilidad.respaldos["sin_clave"] >= 1


# --- Prendida --------------------------------------------------------------------------------------------------------


def test_cochi_contesta_con_nombres_de_vuelta_y_a_claude_solo_salen_fichas(bd, con_ia, claude):
    _, (r,) = platicar(con_ia, bd, FRANK, "Hoy vino Chava a comer y estuvo muy rico")
    assert r.respuesta == "Qué gusto, Frank. ¿Qué comieron Salvador y usted?"
    salido = normalizar(enviado(claude))
    for nombre in ("frank", "francisco", "chava", "salvador", "antonio", "p-0031"):
        assert nombre not in salido, nombre
    assert "[familiar_1]" in salido
    (llamada,) = claude.creadas
    assert llamada["model"] == "claude-sonnet-5-5" and llamada["cache_control"] == {"type": "ephemeral"}
    assert llamada["timeout"] == 8.0
    assert claude.parseadas[0]["model"] == "claude-haiku-5-5"


def test_la_memoria_es_de_6_turnos_y_se_borra_al_terminar(bd, con_ia, claude):
    frases = [f"Hoy hice la cosa número {n} de la casa" for n in range(8)]
    sesion_id, _ = platicar(con_ia, bd, FRANK, *frases)
    ultima = claude.creadas[-1]["messages"]
    assert len(ultima) == 2 * 6 + 1  # 6 turnos anteriores (persona y Cochi) + el actual
    assert [m["role"] for m in ultima[:2]] == ["user", "assistant"]
    assert "número 1" in ultima[0]["content"] and "número 7" in ultima[-1]["content"]
    (estado,) = [e for e in con_ia.estados_en_memoria() if e.id == sesion_id]
    assert len(estado.ia.historial) == 12
    con_ia.terminar(bd, sesion_id, FRANK)
    assert con_ia.estados_en_memoria() == [] and estado.ia is None


def test_la_senal_es_de_la_ia_y_la_version_lo_dice(bd, con_ia, claude):
    claude.clasificacion = clasificacion(senal="tristeza", confianza="alta")
    sesion_id, _ = platicar(con_ia, bd, FRANK, "Hoy amanecí con el ánimo por los suelos")
    (estado,) = [e for e in con_ia.estados_en_memoria() if e.id == sesion_id]
    assert estado.turnos[-1] == (Etiqueta.TRISTEZA, Confianza.ALTA)
    con_ia.terminar(bd, sesion_id, FRANK)
    from app.models import Sesion

    sesion = bd.exec(select(Sesion).where(Sesion.persona_id == FRANK).order_by(Sesion.id.desc())).first()
    assert sesion.version_clasificador.endswith("+claude-haiku-5-5")


def test_la_ia_nunca_dispara_una_accion_aunque_diga_que_piden_un_aviso(bd, con_ia, claude):
    claude.clasificacion = clasificacion(intencion="R1_solicitud_aviso")
    antes = len(bd.exec(select(Alerta)).all())
    _, (r,) = platicar(con_ia, bd, FRANK, "Hoy comí unos tacos muy ricos")
    assert len(bd.exec(select(Alerta)).all()) == antes  # sin alerta: la intención es la de palabras clave
    assert r.respuesta.startswith("Qué gusto, Frank")


def test_un_aviso_pedido_lo_hace_el_guion_sin_preguntarle_a_cochi(bd, con_ia, claude):
    _, (r,) = platicar(con_ia, bd, FRANK, "Dile al Chava que me llame en la tarde")
    assert r.banner is not None and r.banner.regla == "R1"
    assert claude.creadas == []  # el turno era una acción: no se pidió respuesta a la IA


def test_en_crisis_solo_hablan_los_textos_aprobados(bd, con_ia, claude):
    _, (r,) = platicar(con_ia, bd, FRANK, "A veces quisiera ya no estar vivo")
    assert r.modo_crisis and claude.creadas == []
    assert "Qué gusto" not in r.respuesta


def test_sin_consentimiento_no_sale_nada_a_claude(bd, con_ia, claude):
    platicar(con_ia, bd, ROSA, "Hoy comí rico con mi hija")
    assert claude.creadas == [] and claude.parseadas == []


# --- Respaldos -------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize("error, motivo", [(APITimeoutError(), "cochi_tiempo"), (RuntimeError("x"), "cochi_error")])
def test_si_claude_falla_contesta_el_guion_y_lo_cuenta(bd, con_ia, claude, error, motivo):
    claude.error = error
    _, (r,) = platicar(con_ia, bd, FRANK, "mmm pues no sé")
    assert r.respuesta == GUION._g["respuestas_por_senal"]["inconcluso"][0]
    assert con_ia.ia.contabilidad.respaldos[motivo] == 1
    assert con_ia.ia.contabilidad.respaldos[motivo.replace("cochi", "clasificador")] == 1


def test_si_cochi_ofrece_avisar_contesta_el_guion(bd, con_ia, claude):
    claude.respuesta = "¿Quiere que le avise a [FAMILIAR_1] que se siente así?"
    _, (r,) = platicar(con_ia, bd, FRANK, "Hoy comí rico")
    assert "avise" not in r.respuesta
    assert con_ia.ia.contabilidad.respaldos["cochi_ofrece_avisar"] == 1


def test_si_el_filtro_la_rechaza_usa_un_respaldo(bd, con_ia, claude):
    claude.respuesta = "Eso suena a un diagnóstico de ansiedad, [PERSONA]."
    _, (r,) = platicar(con_ia, bd, FRANK, "Hoy comí rico")
    assert r.respuesta in GUION._g["respaldo"]
    assert con_ia.ia.contabilidad.marcas["filtro"] == 1


def test_la_marca_crisis_de_cochi_sensibiliza_y_pregunta_directo_sin_crear_alerta(bd, con_ia, claude):
    claude.respuesta = "[CRISIS]"
    antes = len(bd.exec(select(Alerta)).all())
    sesion_id, (r,) = platicar(con_ia, bd, FRANK, "Ya me cansé de todo esto")
    assert GUION.texto("crisis.pregunta_animo") in r.respuesta and "[CRISIS]" not in r.respuesta  # primer paso (P19)
    assert not r.modo_crisis and len(bd.exec(select(Alerta)).all()) == antes
    (estado,) = [e for e in con_ia.estados_en_memoria() if e.id == sesion_id]
    assert estado.sensibilizada
    assert con_ia.ia.contabilidad.marcas["marca_crisis"] == 1


def test_al_llegar_al_tope_se_apaga_sola(bd, con_ia, claude):
    con_ia.ia.contabilidad.usd = 3.50
    platicar(con_ia, bd, FRANK, "Hoy comí rico")
    assert claude.creadas == [] and con_ia.ia.contabilidad.respaldos["tope"] >= 1


def test_la_contabilidad_suma_tokens_y_costo_sin_texto(bd, con_ia, claude):
    platicar(con_ia, bd, FRANK, "Hoy comí rico", "Y luego fui al mercado")
    c = con_ia.ia.contabilidad
    assert c.llamadas == {"claude-sonnet-5-5": 2, "claude-haiku-5-5": 2}
    assert c.usd == pytest.approx(2 * (1200 * 2 + 60 * 10) / 1e6 + 2 * (800 * 0.10 + 120 * 0.50) / 1e6)
    assert "rico" not in repr(c) and "mercado" not in repr(c)


# --- Privacidad ------------------------------------------------------------------------------------------------------


def test_nada_de_la_platica_queda_en_la_base_ni_en_los_registros(bd, con_ia, claude, motor, caplog):
    caplog.set_level(logging.DEBUG)
    sesion_id, _ = platicar(con_ia, bd, FRANK, "Mi vecina Hortensia me regaló zanahorias moradas")
    con_ia.terminar(bd, sesion_id, FRANK)
    volcado, registro = volcado_de_la_base(motor), normalizar(caplog.text)
    for marca in ("hortensia", "zanahorias moradas", "que comieron"):
        assert marca not in volcado and marca not in registro, marca


# --- Decisión C del 26/11 (#36): una nueva sospecha de la IA en una plática sensibilizada sube a alta -----------------


def _alertas_r4(bd) -> int:
    return sum(1 for a in bd.exec(select(Alerta)).all() if a.regla.value == "R4")


def test_36_la_segunda_sospecha_de_haiku_en_una_platica_sensibilizada_activa_el_protocolo(bd, con_ia, claude):
    claude.clasificacion = clasificacion(senal="tristeza", posible_crisis=True)
    antes = _alertas_r4(bd)
    sesion_id = con_ia.iniciar(bd, FRANK).sesion_id
    primera = con_ia.turno(bd, sesion_id, FRANK, "Ya me cansé de todo esto, la verdad.")
    assert not primera.modo_crisis and GUION.texto("crisis.pregunta_animo") in primera.respuesta  # sensibiliza y pregunta
    segunda = con_ia.turno(bd, sesion_id, FRANK, "No sé, a veces pienso que ya no tiene caso seguir así.")
    assert segunda.modo_crisis and segunda.nivel_crisis == "alta"
    assert _alertas_r4(bd) == antes + 1
    assert con_ia.ia.contabilidad.marcas["crisis_por_ia"] == 1


def test_36_la_marca_crisis_de_cochi_en_una_platica_sensibilizada_tambien(bd, con_ia, claude):
    claude.respuesta = "[CRISIS]"
    sesion_id = con_ia.iniciar(bd, FRANK).sesion_id
    assert not con_ia.turno(bd, sesion_id, FRANK, "Ya me cansé de todo esto.").modo_crisis  # sensibiliza
    r = con_ia.turno(bd, sesion_id, FRANK, "A veces pienso que ya no tiene caso seguir así.")
    assert r.modo_crisis and r.nivel_crisis == "alta"


def test_36_una_sola_sospecha_sin_platica_sensibilizada_no_crea_aviso(bd, con_ia, claude):
    claude.clasificacion = clasificacion(posible_crisis=True)
    antes = _alertas_r4(bd)
    _, (r,) = platicar(con_ia, bd, FRANK, "Ya me cansé de todo esto.")
    assert not r.modo_crisis and _alertas_r4(bd) == antes


def test_36_sin_sospecha_una_platica_sensibilizada_sigue_normal(bd, con_ia, claude):
    claude.clasificacion = clasificacion(posible_crisis=True)
    sesion_id = con_ia.iniciar(bd, FRANK).sesion_id
    con_ia.turno(bd, sesion_id, FRANK, "Ya me cansé de todo esto.")
    claude.clasificacion = clasificacion(posible_crisis=False)
    r = con_ia.turno(bd, sesion_id, FRANK, "Hoy fui a caminar al parque.")
    assert not r.modo_crisis


def test_los_registros_del_sdk_no_bajan_de_advertencias():
    """Con DEBUG, el SDK de Anthropic escribiría el cuerpo de cada pedido: el texto de la plática."""
    assert logging.getLogger("anthropic").getEffectiveLevel() >= logging.WARNING
    assert logging.getLogger("httpx").getEffectiveLevel() >= logging.WARNING


def test_correos_telefonos_y_direcciones_no_salen_a_claude(bd, con_ia, claude):
    platicar(con_ia, bd, FRANK, "Mi vecina me dio su número, el 55 1234 5678; mi correo es frank@ejemplo.com y vivo en la calle Morelos 12.")
    salido = enviado(claude)
    for dato in ("1234", "frank@", "ejemplo.com", "Morelos"):
        assert dato not in salido, dato
    assert "[TELEFONO]" in salido and "[CORREO]" in salido and "[DIRECCION]" in salido


def test_la_ficha_que_escribe_la_persona_sale_sin_telefonos_ni_correos_tambien_al_clasificador(bd, con_ia, claude):
    """P20 (#44): la persona escribe su ficha a mano; «Palabras suyas» llega al clasificador con IA (y la ficha entera a
    Cochi) sin teléfonos ni correos, igual que los turnos."""
    from app.domain import clock
    from app.models import RasgoFicha
    from app.models.enums import CampoFicha, EstadoRasgo, OrigenRasgo

    for campo, valor in (
        (CampoFicha.DICCIONARIO_PERSONAL, "mi compadre = el del 55 1234 5678"),
        (CampoFicha.PREFERENCIAS, "que me escriban a frank@ejemplo.com"),
    ):
        bd.add(RasgoFicha(persona_id=FRANK, campo=campo, valor=valor, origen=OrigenRasgo.FORMULARIO,
                          estado=EstadoRasgo.CONFIRMADO, confirmado_en=clock.ahora()))
    bd.commit()
    platicar(con_ia, bd, FRANK, "Hoy fui al mercado y me encontré a mi compadre.")
    salido = enviado(claude)
    assert claude.parseadas, "el clasificador con IA debía recibir la plática"
    for dato in ("1234", "frank@", "ejemplo.com"):
        assert dato not in salido, dato
    assert "[TELEFONO]" in salido and "[CORREO]" in salido

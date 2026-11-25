"""Voz de Cochi (P15 paso E): POST /hablar devuelve la voz en MP3, en memoria y sin registrar el texto."""

import io
import logging
import os
import tempfile
from pathlib import Path

import av
from fastapi.testclient import TestClient

from app.audio import codificar_mp3
from app.config import Config
from app.main import crear_app

from .conftest import TranscriptorFalso, tono

FRASE = "Fue un gusto platicar con usted, Hortensia."


def duracion_mp3(datos: bytes) -> float:
    with av.open(io.BytesIO(datos)) as contenedor:
        pista = contenedor.streams.audio[0]
        return sum(cuadro.samples for cuadro in contenedor.decode(pista)) / pista.rate


def test_devuelve_la_voz_en_mp3_con_su_duracion(cliente_cochi, sintetizador):
    r = cliente_cochi.post("/hablar", json={"texto": FRASE})
    assert r.status_code == 200
    assert r.headers["content-type"] == "audio/mpeg"
    segundos = 0.5 * len(FRASE.split())
    assert float(r.headers["x-duracion-s"]) == segundos
    assert abs(duracion_mp3(r.content) - segundos) < 0.1  # el MP3 se puede leer y dura lo mismo
    assert sintetizador.caracteres == [len(FRASE)]


def test_salud_dice_que_voz_de_cochi_hay_y_sus_voces(cliente_cochi):
    assert cliente_cochi.get("/salud").json()["voz_de_cochi"] == {"motor": "falso", "voz": "dora", "voces": ["dora", "alex"]}


def test_se_puede_pedir_cada_voz_y_sin_voz_va_la_de_omision(cliente_cochi, sintetizador):
    assert cliente_cochi.post("/hablar", json={"texto": FRASE, "voz": "alex"}).status_code == 200
    assert cliente_cochi.post("/hablar", json={"texto": FRASE}).status_code == 200
    assert sintetizador.voces_pedidas == ["alex", None]


def test_una_voz_que_no_existe_responde_400(cliente_cochi, sintetizador):
    r = cliente_cochi.post("/hablar", json={"texto": FRASE, "voz": "pedro"})
    assert r.status_code == 400 and "Hortensia" not in r.text
    assert sintetizador.caracteres == []


def test_sin_motor_responde_503_y_salud_lo_dice(transcriptor):
    with TestClient(crear_app(Config(motor_cochi="ninguno"), transcriptor)) as c:
        assert c.get("/salud").json()["voz_de_cochi"] is None
        assert c.post("/hablar", json={"texto": FRASE}).status_code == 503


def test_un_motor_desconocido_no_tumba_el_servicio(transcriptor):
    with TestClient(crear_app(Config(motor_cochi="no-existe"), transcriptor)) as c:
        assert c.get("/salud").json()["status"] == "ok"  # la voz a texto sigue funcionando
        assert c.post("/hablar", json={"texto": FRASE}).status_code == 503


def test_texto_vacio_o_demasiado_largo(cliente_cochi, sintetizador):
    assert cliente_cochi.post("/hablar", json={"texto": "   "}).status_code == 400
    assert cliente_cochi.post("/hablar", json={"texto": "a" * 1001}).status_code == 413
    assert sintetizador.caracteres == []


def test_un_cuerpo_mal_formado_no_repite_lo_que_llego(cliente_cochi):
    r = cliente_cochi.post("/hablar", json={"text": FRASE})
    assert r.status_code == 422
    assert "Hortensia" not in r.text


def test_no_registra_ni_escribe_el_texto(cliente_cochi, caplog):
    carpetas = (tempfile.gettempdir(), os.getcwd())
    antes = {p for c in carpetas for p in Path(c).rglob("*") if p.is_file()}
    with caplog.at_level(logging.DEBUG):
        assert cliente_cochi.post("/hablar", json={"texto": FRASE}).status_code == 200
    assert "Hortensia" not in caplog.text
    nuevos = {p for c in carpetas for p in Path(c).rglob("*") if p.is_file()} - antes
    assert {p for p in nuevos if "__pycache__" not in p.parts and ".pytest_cache" not in p.parts} == set()


def test_un_error_del_motor_no_devuelve_detalles():
    class Roto:
        motor, voz, voces, tasa = "roto", "rota", ("rota",), 24_000

        def sintetizar(self, texto, voz=None):
            raise RuntimeError(f"detalle interno: {texto}")

    with TestClient(crear_app(Config(), TranscriptorFalso(), Roto()), raise_server_exceptions=False) as c:
        r = c.post("/hablar", json={"texto": FRASE})
    assert r.status_code == 500
    assert r.json() == {"detail": "Error del servicio de voz."}


def test_codificar_mp3_respeta_la_duracion():
    assert abs(duracion_mp3(codificar_mp3(tono(2.0, 24_000), 24_000)) - 2.0) < 0.1

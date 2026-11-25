"""Turno por voz (P15, docs/08 §8): el audio pasa al servicio de voz y el texto entra al mismo turno de siempre.

Se usa un servicio de voz falso: estas pruebas no necesitan el modelo ni la GPU (las del servicio están en voz/).
"""

import io
import logging
import os
import tempfile
import urllib.error
from pathlib import Path
from types import SimpleNamespace

import pytest

from app.domain.texto import normalizar
from app.routers import sesiones as router_sesiones
from app.servicios import voz as servicio_voz

from .test_privacidad import volcado_de_la_base

LUIS = {"X-Demo-User": "P-0007"}
FRANK = {"X-Demo-User": "P-0031"}
WEBM = {"Content-Type": "audio/webm"}
AUDIO = b"bytes de audio ficticio"


class VozFalsa:
    """Devuelve el texto indicado (o lanza el error indicado) y recuerda solo el tamaño y el tipo de cada audio."""

    def __init__(self):
        self.texto, self.error, self.llamadas = "Me siento solo, nadie me visita.", None, []

    def __call__(self, audio: bytes, tipo: str | None):
        self.llamadas.append((len(audio), tipo))
        if self.error is not None:
            raise self.error
        return servicio_voz.Transcripcion(self.texto, 2.0)


@pytest.fixture
def voz(monkeypatch):
    falsa = VozFalsa()
    monkeypatch.setattr(servicio_voz, "transcribir", falsa)
    return falsa


def iniciar(cliente, quien=LUIS) -> str:
    return cliente.post("/sesiones/iniciar", headers=quien).json()["sesion_id"]


def turno_voz(cliente, sesion_id, quien=LUIS, audio=AUDIO):
    return cliente.post(f"/sesiones/{sesion_id}/turno-voz", content=audio, headers={**quien, **WEBM})


# --- El mismo turno de siempre -------------------------------------------------------------------------------------


def test_un_turno_por_voz_devuelve_lo_que_se_entendio_y_la_respuesta_de_cochi(cliente, voz):
    r = turno_voz(cliente, iniciar(cliente))
    assert r.status_code == 200, r.text
    cuerpo = r.json()
    assert set(cuerpo) == {"transcripcion", "respuesta", "modo_crisis", "nivel_crisis", "banner", "esperando_confirmacion"}
    assert cuerpo["transcripcion"] == "Me siento solo, nadie me visita."
    assert cuerpo["respuesta"] and not cuerpo["modo_crisis"]
    assert voz.llamadas == [(len(AUDIO), "audio/webm")]


def test_una_frase_de_crisis_por_voz_sigue_el_protocolo_de_crisis(cliente, voz):
    voz.texto = "A veces quisiera ya no estar vivo"
    r = turno_voz(cliente, iniciar(cliente, FRANK), FRANK).json()
    assert r["modo_crisis"] and r["nivel_crisis"] == "alta"


def test_una_peticion_de_aviso_por_voz_crea_la_r1_como_por_escrito(cliente, voz):
    voz.texto = "Dile al Chava que me llame en la tarde"
    r = turno_voz(cliente, iniciar(cliente, FRANK), FRANK).json()
    assert r["banner"] == {"regla": "R1", "para": "familiar", "nombre": "Salvador"}


# --- Permisos: el audio de una petición inválida nunca se manda a transcribir ---------------------------------------


def test_un_familiar_no_puede_mandar_voz_y_su_audio_no_se_transcribe(cliente, voz):
    sesion_id = iniciar(cliente)
    r = turno_voz(cliente, sesion_id, {"X-Demo-User": "F-ANA"})
    assert r.status_code == 403
    assert voz.llamadas == []


def test_otra_persona_no_puede_mandar_voz_a_una_platica_ajena(cliente, voz):
    r = turno_voz(cliente, iniciar(cliente), {"X-Demo-User": "P-0012"})
    assert r.status_code == 403
    assert voz.llamadas == []


def test_una_platica_que_no_existe_es_404_sin_transcribir(cliente, voz):
    assert turno_voz(cliente, "no-existe").status_code == 404
    assert voz.llamadas == []


def test_un_audio_demasiado_grande_es_413_sin_transcribir(cliente, voz, monkeypatch):
    monkeypatch.setattr(router_sesiones, "get_settings", lambda: SimpleNamespace(voz_max_bytes=10))
    r = turno_voz(cliente, iniciar(cliente))
    assert r.status_code == 413 and r.json()["detail"]["motivo"] == "audio_largo"
    assert voz.llamadas == []


def test_sin_audio_es_400_sin_transcribir(cliente, voz):
    r = turno_voz(cliente, iniciar(cliente), audio=b"")
    assert r.status_code == 400 and r.json()["detail"]["motivo"] == "audio_invalido"
    assert voz.llamadas == []


# --- Cuando la voz falla, la app sabe qué decir (y la plática sigue) -------------------------------------------------


@pytest.mark.parametrize(
    "error, codigo, motivo",
    [
        (servicio_voz.VozNoDisponible(), 503, "voz_no_disponible"),
        (servicio_voz.AudioInvalido(), 400, "audio_invalido"),
        (servicio_voz.AudioDemasiadoLargo(), 413, "audio_largo"),
    ],
)
def test_los_errores_del_servicio_de_voz_llegan_con_un_motivo(cliente, voz, error, codigo, motivo):
    voz.error = error
    r = turno_voz(cliente, iniciar(cliente))
    assert r.status_code == codigo
    assert r.json()["detail"]["motivo"] == motivo


def test_si_no_se_entendio_nada_es_422_y_no_cuenta_como_turno(cliente, voz):
    voz.texto = ""
    sesion_id = iniciar(cliente)
    r = turno_voz(cliente, sesion_id)
    assert r.status_code == 422 and r.json()["detail"]["motivo"] == "sin_voz"
    (estado,) = [e for e in router_sesiones.servicio.estados_en_memoria() if e.id == sesion_id]
    assert estado.turnos == []
    # La plática sigue: el siguiente turno por voz funciona.
    voz.texto = "Amanecí tranquilo"
    assert turno_voz(cliente, sesion_id).status_code == 200


# --- Privacidad (CLAUDE.md, regla 1) --------------------------------------------------------------------------------

MARCAS = ["hortensia", "zanahorias moradas"]


def test_lo_que_se_entendio_no_queda_en_la_base_ni_en_los_registros(cliente, voz, motor, caplog):
    caplog.set_level(logging.DEBUG)
    voz.texto = "Mi vecina Hortensia me regaló zanahorias moradas y me siento solo"
    sesion_id = iniciar(cliente)
    assert turno_voz(cliente, sesion_id).status_code == 200
    cliente.post(f"/sesiones/{sesion_id}/terminar", headers=LUIS)
    volcado, registro = volcado_de_la_base(motor), normalizar(caplog.text)
    for marca in MARCAS:
        assert marca not in volcado and marca not in registro, marca


def test_el_audio_no_se_escribe_en_archivos(cliente, voz):
    def archivos():
        return {p for c in (tempfile.gettempdir(), os.getcwd()) for p in Path(c).rglob("*") if p.is_file()}

    antes = archivos()
    assert turno_voz(cliente, iniciar(cliente)).status_code == 200
    nuevos = {p for p in archivos() - antes if "__pycache__" not in p.parts and ".pytest_cache" not in p.parts}
    assert nuevos == set()


# --- Cliente del servicio de voz ------------------------------------------------------------------------------------


class _Respuesta(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False


@pytest.mark.parametrize(
    "falla, esperado",
    [
        (urllib.error.HTTPError("http://voz", 400, "x", {}, None), servicio_voz.AudioInvalido),
        (urllib.error.HTTPError("http://voz", 413, "x", {}, None), servicio_voz.AudioDemasiadoLargo),
        (urllib.error.HTTPError("http://voz", 503, "x", {}, None), servicio_voz.VozNoDisponible),
        (urllib.error.URLError("sin conexión"), servicio_voz.VozNoDisponible),
        (TimeoutError(), servicio_voz.VozNoDisponible),
    ],
)
def test_el_cliente_traduce_las_fallas_del_servicio(monkeypatch, falla, esperado):
    def urlopen(*_args, **_kwargs):
        raise falla

    monkeypatch.setattr(servicio_voz.urllib.request, "urlopen", urlopen)
    with pytest.raises(esperado):
        servicio_voz.transcribir(AUDIO, "audio/webm")


def test_el_cliente_manda_el_audio_tal_cual_y_lee_el_texto(monkeypatch):
    vistas = []

    def urlopen(peticion, timeout):
        vistas.append((peticion.full_url, peticion.data, peticion.get_header("Content-type")))
        return _Respuesta(b'{"texto": " Hola, Cochi. ", "duracion_s": 1.5, "segundos": 0.3}')

    monkeypatch.setattr(servicio_voz.urllib.request, "urlopen", urlopen)
    assert servicio_voz.transcribir(AUDIO, "audio/webm") == servicio_voz.Transcripcion("Hola, Cochi.", 1.5)
    assert vistas == [("http://voz:8100/transcribir", AUDIO, "audio/webm")]

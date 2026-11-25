"""Voz de Cochi (P15 paso E): POST /voz/cochi → enlace temporal → GET /voz/audio/{token}; GET /voz/estado.

El servicio de voz es falso: estas pruebas no necesitan el modelo ni la GPU (las del servicio están en voz/).
"""

import io
import logging
import time
import urllib.error

import pytest

from app.domain.texto import normalizar
from app.routers import voz as router_voz
from app.servicios import audios_cochi
from app.servicios import voz as servicio_voz

from .test_privacidad import volcado_de_la_base

CARMEN = {"X-Demo-User": "P-0012"}
ANA = {"X-Demo-User": "F-ANA"}
MP3 = b"ID3 audio ficticio"


class VozDeCochiFalsa:
    def __init__(self):
        self.textos: list[int] = []  # solo el largo de cada texto
        self.voces: list[str | None] = []
        self.error: Exception | None = None

    def __call__(self, texto: str, voz: str | None = None) -> servicio_voz.AudioDeCochi:
        self.textos.append(len(texto))
        self.voces.append(voz)
        if self.error:
            raise self.error
        return servicio_voz.AudioDeCochi(MP3, "audio/mpeg", 3.25)


@pytest.fixture
def cochi(monkeypatch):
    falsa = VozDeCochiFalsa()
    monkeypatch.setattr(servicio_voz, "sintetizar", falsa)
    audios_cochi.almacen.vaciar()
    yield falsa
    audios_cochi.almacen.vaciar()


@pytest.fixture(autouse=True)
def estado_nuevo():
    router_voz.olvidar_estado()
    yield
    router_voz.olvidar_estado()


def test_la_voz_de_cochi_llega_por_un_enlace_temporal(cliente, cochi):
    r = cliente.post("/voz/cochi", json={"texto": "¡Buenos días, Carmen!"}, headers=CARMEN)
    assert r.status_code == 200, r.text
    cuerpo = r.json()
    assert cuerpo["audio"].startswith("/voz/audio/") and cuerpo["duracion_s"] == 3.25
    audio = cliente.get(cuerpo["audio"])  # sin encabezado: el reproductor del navegador no lo manda
    assert audio.status_code == 200
    assert audio.content == MP3
    assert audio.headers["content-type"] == "audio/mpeg"
    assert audio.headers["cache-control"] == "no-store"
    assert cliente.get(cuerpo["audio"]).status_code == 200  # el reproductor puede volver a pedirlo


def test_la_voz_elegida_llega_al_servicio_de_voz(cliente, cochi):
    assert cliente.post("/voz/cochi", json={"texto": "Hola", "voz": "alex"}, headers=CARMEN).status_code == 200
    assert cliente.post("/voz/cochi", json={"texto": "Hola"}, headers=CARMEN).status_code == 200
    assert cochi.voces == ["alex", None]
    assert cliente.post("/voz/cochi", json={"texto": "Hola", "voz": "Alex; rm"}, headers=CARMEN).status_code == 422


def test_cualquier_usuario_de_la_demo_puede_oir_a_cochi_pero_no_sin_usuario(cliente, cochi):
    assert cliente.post("/voz/cochi", json={"texto": "Escuchar"}, headers=ANA).status_code == 200
    assert cliente.post("/voz/cochi", json={"texto": "Escuchar"}).status_code == 401
    assert cochi.textos == [len("Escuchar")]


def test_un_token_inventado_o_vencido_es_404(cliente, cochi, monkeypatch):
    assert cliente.get("/voz/audio/inventado").status_code == 404
    ahora = [1000.0]
    almacen = audios_cochi.AlmacenDeAudios(vida_s=120, tiempo=lambda: ahora[0])
    monkeypatch.setattr(router_voz, "almacen", almacen)
    ruta = cliente.post("/voz/cochi", json={"texto": "Hola"}, headers=CARMEN).json()["audio"]
    ahora[0] += 119
    assert cliente.get(ruta).status_code == 200
    ahora[0] += 2
    assert cliente.get(ruta).status_code == 404
    assert almacen.cuantos() == 0


def test_el_almacen_suelta_el_audio_mas_viejo():
    almacen = audios_cochi.AlmacenDeAudios(maximo=2)
    audio = servicio_voz.AudioDeCochi(MP3, "audio/mpeg", 1.0)
    primero, segundo, tercero = (almacen.agregar(audio) for _ in range(3))
    assert almacen.obtener(primero) is None
    assert almacen.obtener(segundo) and almacen.obtener(tercero)
    assert len({primero, segundo, tercero}) == 3


def test_texto_vacio_o_largo_es_422_sin_repetirlo(cliente, cochi):
    assert cliente.post("/voz/cochi", json={"texto": ""}, headers=CARMEN).status_code == 422
    r = cliente.post("/voz/cochi", json={"texto": "Hortensia " * 200}, headers=CARMEN)
    assert r.status_code == 422 and "Hortensia" not in r.text
    assert cochi.textos == []


def test_sin_servicio_de_voz_es_503_con_motivo(cliente, cochi):
    cochi.error = servicio_voz.VozNoDisponible()
    r = cliente.post("/voz/cochi", json={"texto": "Hola"}, headers=CARMEN)
    assert r.status_code == 503 and r.json()["detail"]["motivo"] == "voz_no_disponible"


def test_el_texto_no_queda_en_la_base_ni_en_los_registros(cliente, cochi, motor, caplog):
    caplog.set_level(logging.DEBUG)
    cliente.post("/voz/cochi", json={"texto": "Mi vecina Hortensia trajo zanahorias moradas"}, headers=CARMEN)
    volcado, registro = volcado_de_la_base(motor), normalizar(caplog.text)
    for marca in ("hortensia", "zanahorias moradas"):
        assert marca not in volcado and marca not in registro


# --- Estado --------------------------------------------------------------------------------------------------------


def test_el_estado_dice_que_partes_de_la_voz_estan_listas_y_se_recuerda_un_rato(cliente, monkeypatch):
    llamadas = []

    def salud(_espera):
        llamadas.append(1)
        return {"voz_a_texto": True, "voz_de_cochi": True, "voces": ["dora", "alex"]}

    monkeypatch.setattr(servicio_voz, "salud", salud)
    esperado = {"voz_a_texto": True, "voz_de_cochi": True, "voces": ["dora", "alex"]}
    assert cliente.get("/voz/estado").json() == esperado
    assert cliente.get("/voz/estado").json() == esperado
    assert len(llamadas) == 1


def test_si_el_servicio_de_voz_tarda_el_estado_dice_que_no_hay_voz(cliente, monkeypatch):
    monkeypatch.setattr(router_voz, "ESPERA_SALUD_S", 0.1)
    monkeypatch.setattr(servicio_voz, "salud", lambda _espera: time.sleep(2) or {"voz_a_texto": True, "voz_de_cochi": True})
    inicio = time.monotonic()
    assert cliente.get("/voz/estado").json() == {"voz_a_texto": False, "voz_de_cochi": False, "voces": []}
    assert time.monotonic() - inicio < 1.5


# --- Cliente del servicio de voz -------------------------------------------------------------------------------------


class _Respuesta(io.BytesIO):
    def __init__(self, datos: bytes, encabezados: dict[str, str]):
        super().__init__(datos)
        self.headers = encabezados

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False


def test_el_cliente_pide_la_voz_y_lee_tipo_y_duracion(monkeypatch):
    vistas = []

    def urlopen(peticion, timeout):
        vistas.append((peticion.full_url, peticion.data))
        return _Respuesta(MP3, {"Content-Type": "audio/mpeg", "X-Duracion-S": "2.50"})

    monkeypatch.setattr(servicio_voz.urllib.request, "urlopen", urlopen)
    assert servicio_voz.sintetizar("Hola") == servicio_voz.AudioDeCochi(MP3, "audio/mpeg", 2.5)
    assert servicio_voz.sintetizar("Hola", "alex") == servicio_voz.AudioDeCochi(MP3, "audio/mpeg", 2.5)
    assert vistas == [
        ("http://voz:8100/hablar", b'{"texto": "Hola"}'),
        ("http://voz:8100/hablar", b'{"texto": "Hola", "voz": "alex"}'),
    ]


@pytest.mark.parametrize(
    "falla",
    [urllib.error.HTTPError("http://voz", 503, "x", {}, None), urllib.error.URLError("sin conexión"), TimeoutError()],
)
def test_el_cliente_traduce_las_fallas_de_la_voz_de_cochi(monkeypatch, falla):
    def urlopen(*_args, **_kwargs):
        raise falla

    monkeypatch.setattr(servicio_voz.urllib.request, "urlopen", urlopen)
    with pytest.raises(servicio_voz.VozNoDisponible):
        servicio_voz.sintetizar("Hola")
    assert servicio_voz.salud(1) == {"voz_a_texto": False, "voz_de_cochi": False, "voces": []}


def test_salud_lee_lo_que_dice_el_servicio(monkeypatch):
    cuerpo = b'{"status": "ok", "voz_de_cochi": {"motor": "kokoro-82m", "voz": "dora", "voces": ["dora", "alex"]}}'
    monkeypatch.setattr(servicio_voz.urllib.request, "urlopen", lambda *_a, **_k: _Respuesta(cuerpo, {}))
    assert servicio_voz.salud(1) == {"voz_a_texto": True, "voz_de_cochi": True, "voces": ["dora", "alex"]}

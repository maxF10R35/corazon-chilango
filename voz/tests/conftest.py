import io
import wave

import av
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.config import Config
from app.main import crear_app

TEXTO_FALSO = "texto ficticio que nunca debe quedar registrado"


class TranscriptorFalso:
    """Sin modelo: devuelve un texto fijo y recuerda solo cuántas muestras recibió."""

    dispositivo, modelo = "falso", "falso"

    def __init__(self):
        self.muestras: list[int] = []

    def transcribir(self, senal):
        self.muestras.append(senal.size)
        return TEXTO_FALSO


def tono(segundos: float, tasa: int = 48_000) -> np.ndarray:
    t = np.arange(int(segundos * tasa)) / tasa
    return (0.3 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)


def audio(formato: str, segundos: float = 2.0) -> bytes:
    """Un tono en el formato que mandaría el navegador (webm/ogg con Opus), Android (m4a con AAC) o un wav."""
    buf = io.BytesIO()
    if formato == "wav":
        with wave.open(buf, "wb") as w:
            w.setnchannels(1), w.setsampwidth(2), w.setframerate(16_000)
            w.writeframes((tono(segundos, 16_000) * 32767).astype(np.int16).tobytes())
        return buf.getvalue()
    contenedor, codec = {"webm": ("webm", "libopus"), "ogg": ("ogg", "libopus"), "m4a": ("mp4", "aac")}[formato]
    senal = tono(segundos)
    with av.open(buf, mode="w", format=contenedor) as salida:
        pista = salida.add_stream(codec, rate=48_000, layout="mono")
        cuadro = av.AudioFrame.from_ndarray(senal.reshape(1, -1), format="flt", layout="mono")
        cuadro.rate = 48_000
        for paquete in pista.encode(cuadro):
            salida.mux(paquete)
        for paquete in pista.encode(None):
            salida.mux(paquete)
    return buf.getvalue()


@pytest.fixture
def transcriptor():
    return TranscriptorFalso()


@pytest.fixture
def cliente(transcriptor):
    with TestClient(crear_app(Config(max_segundos=60, max_bytes=10_000_000), transcriptor)) as c:
        yield c


class SintetizadorFalso:
    """Sin modelo: medio segundo de tono por cada palabra; recuerda solo cuántos caracteres y qué voz recibió."""

    motor, voz, voces, tasa = "falso", "dora", ("dora", "alex"), 24_000

    def __init__(self):
        self.caracteres: list[int] = []
        self.voces_pedidas: list[str | None] = []

    def sintetizar(self, texto: str, voz: str | None = None) -> np.ndarray:
        if voz is not None and voz not in self.voces:
            from app.sintetizador import VozDesconocida

            raise VozDesconocida(voz)
        self.caracteres.append(len(texto))
        self.voces_pedidas.append(voz)
        return tono(0.5 * len(texto.split()), self.tasa)


@pytest.fixture
def sintetizador():
    return SintetizadorFalso()


@pytest.fixture
def cliente_cochi(transcriptor, sintetizador):
    with TestClient(crear_app(Config(), transcriptor, sintetizador)) as c:
        yield c

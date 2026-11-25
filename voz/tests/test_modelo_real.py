"""Prueba con los modelos reales (Whisper large-v3-turbo y Kokoro-82M) y frases ficticias sintéticas.

Se corre a mano porque necesita los modelos descargados en modelos/ y tarda unos segundos:
    docker compose -f compose.yaml -f compose.gpu.yaml run --rm -e VOZ_MODELO_REAL=1 voz pytest -q tests/test_modelo_real.py
"""

import os
import re
import subprocess
import unicodedata
from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.config import leer_config
from app.main import crear_app

pytestmark = pytest.mark.skipif(os.environ.get("VOZ_MODELO_REAL") != "1", reason="Use VOZ_MODELO_REAL=1.")

FRASES = [
    "Amanecí tranquila, salí a caminar al jardín.",
    "Dile al Chava que me llame en la tarde.",
    "Tengo mis pastillas en la mesa para no olvidarlas.",
]


def palabras(texto: str) -> list[str]:
    texto = unicodedata.normalize("NFD", texto.lower())
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-zñ0-9 ]+", " ", texto).split()


@pytest.mark.parametrize("frase", FRASES)
def test_el_modelo_real_transcribe_frases_sinteticas(frase):
    wav = subprocess.run(["espeak-ng", "-v", "es-419", "-s", "140", "--stdout", frase], capture_output=True, check=True).stdout
    with TestClient(crear_app(leer_config())) as c:
        assert c.get("/salud").json()["status"] == "ok"
        r = c.post("/transcribir", content=wav)
    assert r.status_code == 200
    assert palabras(r.json()["texto"]) == palabras(frase)


@pytest.fixture(scope="module")
def con_kokoro():
    with TestClient(crear_app(replace(leer_config(), motor_cochi="kokoro"))) as c:
        yield c


@pytest.mark.parametrize("voz", ["dora", "alex"])
def test_la_voz_de_cochi_se_entiende_y_el_texto_no_se_registra(con_kokoro, voz, capfd, caplog):
    frase = "Fue un gusto platicar con usted, Carmen. Aquí estoy cuando quiera platicar."
    assert con_kokoro.get("/salud").json()["voz_de_cochi"]["voces"] == ["dora", "alex"]
    capfd.readouterr()  # descarta lo que salió al cargar los modelos
    mp3 = con_kokoro.post("/hablar", json={"texto": frase, "voz": voz})
    assert mp3.status_code == 200 and mp3.headers["content-type"] == "audio/mpeg"
    oido = con_kokoro.post("/transcribir", content=mp3.content).json()["texto"]
    assert palabras(oido) == palabras(frase)
    salida = capfd.readouterr()
    assert "Carmen" not in salida.out + salida.err + caplog.text

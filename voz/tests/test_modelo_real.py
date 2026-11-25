"""Prueba con el modelo real (Whisper large-v3-turbo) y frases ficticias sintéticas (espeak-ng).

Se corre a mano porque necesita el modelo descargado en modelos/ y tarda unos segundos:
    docker compose -f compose.yaml -f compose.gpu.yaml run --rm -e VOZ_MODELO_REAL=1 voz pytest -q tests/test_modelo_real.py
"""

import os
import re
import subprocess
import unicodedata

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

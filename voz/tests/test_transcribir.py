"""Servicio de voz (P15, docs/08 §8): formatos reales, límites y privacidad, con un transcriptor falso."""

import logging
import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Config
from app.main import crear_app

from .conftest import TEXTO_FALSO, TranscriptorFalso, audio


@pytest.mark.parametrize("formato", ["webm", "ogg", "m4a", "wav"])
def test_transcribe_los_formatos_del_navegador_y_del_celular(cliente, transcriptor, formato):
    r = cliente.post("/transcribir", content=audio(formato, 2.0))
    assert r.status_code == 200, r.text
    cuerpo = r.json()
    assert cuerpo["texto"] == TEXTO_FALSO
    assert cuerpo["duracion_s"] == pytest.approx(2.0, abs=0.1)
    # Whisper recibe mono a 16 kHz, sin importar el formato de entrada.
    assert transcriptor.muestras[0] == pytest.approx(32_000, abs=1_600)


def test_sin_audio_responde_400(cliente):
    r = cliente.post("/transcribir", content=b"")
    assert r.status_code == 400


def test_un_archivo_que_no_es_audio_responde_400_sin_repetir_lo_que_llego(cliente):
    r = cliente.post("/transcribir", content=b"esto no es audio: texto ficticio de prueba")
    assert r.status_code == 400
    assert "texto ficticio" not in r.text


def test_una_grabacion_de_mas_de_60_segundos_responde_413(cliente, transcriptor):
    r = cliente.post("/transcribir", content=audio("wav", 61))
    assert r.status_code == 413
    assert transcriptor.muestras == []  # no llega al modelo


def test_un_cuerpo_demasiado_grande_responde_413_antes_de_decodificar(transcriptor):
    with TestClient(crear_app(Config(max_bytes=1_000), transcriptor)) as c:
        r = c.post("/transcribir", content=audio("wav", 1))
    assert r.status_code == 413
    assert transcriptor.muestras == []


def test_sin_modelo_el_servicio_arranca_y_lo_dice(tmp_path):
    with TestClient(crear_app(Config(modelo_dir=str(tmp_path / "no-existe")))) as c:
        assert c.get("/salud").json()["status"] == "sin_modelo"
        assert c.post("/transcribir", content=audio("wav", 1)).status_code == 503


def test_salud_dice_el_dispositivo_y_el_maximo(cliente):
    assert cliente.get("/salud").json() == {
        "status": "ok", "dispositivo": "falso", "modelo": "falso", "max_segundos": 60, "voz_de_cochi": None,
    }


# --- Privacidad (CLAUDE.md, regla 1): el audio y el texto solo viven en memoria -----------------------------------


def _archivos(*carpetas: str) -> set[Path]:
    return {p for c in carpetas for p in Path(c).rglob("*") if p.is_file()}


def test_no_escribe_archivos_al_transcribir(cliente):
    carpetas = (tempfile.gettempdir(), os.getcwd())
    antes = _archivos(*carpetas)
    for formato in ("webm", "ogg", "m4a", "wav"):
        assert cliente.post("/transcribir", content=audio(formato)).status_code == 200
    nuevos = {p for p in _archivos(*carpetas) - antes if "__pycache__" not in p.parts and ".pytest_cache" not in p.parts}
    assert nuevos == set()


def test_no_registra_el_texto_ni_en_errores(cliente, caplog):
    with caplog.at_level(logging.DEBUG):
        cliente.post("/transcribir", content=audio("webm"))
        cliente.post("/transcribir", content=b"texto ficticio de prueba que no es audio")
    assert TEXTO_FALSO not in caplog.text
    assert "texto ficticio de prueba" not in caplog.text


def test_un_error_inesperado_no_devuelve_detalles(transcriptor):
    class Roto(TranscriptorFalso):
        def transcribir(self, senal):
            raise RuntimeError("detalle interno con texto ficticio")

    with TestClient(crear_app(Config(), Roto()), raise_server_exceptions=False) as c:
        r = c.post("/transcribir", content=audio("wav", 1))
    assert r.status_code == 500
    assert r.json() == {"detail": "Error del servicio de voz."}

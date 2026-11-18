import pytest
from fastapi.testclient import TestClient

from app.config import get_settings
from app.main import create_app


@pytest.fixture
def client(monkeypatch):
    monkeypatch.delenv("CORS_ORIGEN_LAN", raising=False)
    get_settings.cache_clear()
    yield TestClient(create_app())
    get_settings.cache_clear()


def preflight(client: TestClient, origen: str):
    return client.options(
        "/health",
        headers={"Origin": origen, "Access-Control-Request-Method": "GET"},
    )


def test_health_responde_estado_nombre_y_modo(client):
    respuesta = client.get("/health")
    assert respuesta.status_code == 200
    assert respuesta.json() == {"status": "ok", "app": "Corazón Chilango", "modo": "demo"}


def test_cors_permite_la_app_web_en_localhost_8081(client):
    respuesta = preflight(client, "http://localhost:8081")
    assert respuesta.headers.get("access-control-allow-origin") == "http://localhost:8081"


def test_cors_rechaza_un_origen_desconocido(client):
    respuesta = preflight(client, "http://sitio-desconocido.example")
    assert "access-control-allow-origin" not in respuesta.headers


def test_cors_acepta_el_origen_lan_configurado(monkeypatch):
    monkeypatch.setenv("CORS_ORIGEN_LAN", "http://192.168.1.50:8081")
    get_settings.cache_clear()
    try:
        respuesta = preflight(TestClient(create_app()), "http://192.168.1.50:8081")
        assert respuesta.headers.get("access-control-allow-origin") == "http://192.168.1.50:8081"
    finally:
        get_settings.cache_clear()

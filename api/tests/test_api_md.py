"""docs/API.md se genera recorriendo la demo; esta prueba falla si un endpoint nuevo queda sin rol o sin ejemplo."""

from app.main import create_app
from scripts.generar_api_md import ROLES, generar, rutas_de


def test_cada_endpoint_tiene_rol_documentado():
    assert set(rutas_de(create_app())) == set(ROLES)


def test_el_recorrido_documenta_todos_los_endpoints_con_respuesta_2xx():
    documento = generar()  # sale con SystemExit si un ejemplo no responde 2xx o falta un endpoint
    for metodo, ruta in ROLES:
        assert f"### `{metodo} {ruta}`" in documento
    assert "<id temporal de la plática>" in documento and "<token de un solo uso>" in documento

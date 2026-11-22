from app.domain import clock


def test_reset_reinicia_reloj_y_carga_la_semilla(cliente_demo):
    clock.adelantar(30)
    respuesta = cliente_demo.post("/demo/reset", headers={"X-Demo-User": "DEMO"})
    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert cuerpo["reloj"] == "2026-11-23T09:00:00-06:00"
    assert cuerpo["conteos"]["personas"] == 5
    assert cuerpo["conteos"]["sesiones"] == 26


def test_usuarios_demo_lista_los_perfiles_sin_comentarios(cliente_demo):
    respuesta = cliente_demo.get("/demo/usuarios")
    assert respuesta.status_code == 200
    usuarios = respuesta.json()
    ids = [u["id"] for u in usuarios]
    assert ids[:3] == ["P-0012", "P-0007", "P-0021"]
    assert {"F-ELENA", "P-0031", "F-SALVADOR", "F-TONO", "C-COY01", "DEMO"} <= set(ids)
    assert all(set(u) == {"id", "rol", "etiqueta"} for u in usuarios)


def test_sin_modo_demo_no_existen_las_rutas_de_demo(monkeypatch):
    from fastapi.testclient import TestClient

    from app.config import get_settings
    from app.main import create_app

    monkeypatch.setenv("MODO", "produccion")
    get_settings.cache_clear()
    try:
        assert TestClient(create_app()).get("/demo/usuarios").status_code == 404
    finally:
        get_settings.cache_clear()

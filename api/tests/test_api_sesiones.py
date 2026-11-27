"""Endpoints de conversación: autenticación simulada y forma de las respuestas."""

LUIS = {"X-Demo-User": "P-0007"}


def test_una_platica_completa_por_la_api(cliente):
    inicio = cliente.post("/sesiones/iniciar", headers=LUIS)
    assert inicio.status_code == 200
    cuerpo = inicio.json()
    assert set(cuerpo) == {
        "sesion_id", "saludo", "consentimiento", "esperando_confirmacion", "frases_sugeridas", "ia_cochi", "ia_clasificador"
    }
    assert cuerpo["ia_cochi"] is False and cuerpo["ia_clasificador"] is False  # P18: sin IA, sin aviso a la persona
    assert cuerpo["consentimiento"] and not cuerpo["esperando_confirmacion"]

    turno = cliente.post(f"/sesiones/{cuerpo['sesion_id']}/turno", json={"texto": "Me siento solo, nadie me visita."}, headers=LUIS)
    assert set(turno.json()) == {"respuesta", "modo_crisis", "nivel_crisis", "banner", "esperando_confirmacion"}

    cierre = cliente.post(f"/sesiones/{cuerpo['sesion_id']}/terminar", headers=LUIS).json()
    assert cierre["guardada"] and cierre["banner"] == {"regla": "R2", "para": "familiar", "nombre": "Ana"}


def test_sin_encabezado_de_usuario_es_401(cliente):
    assert cliente.post("/sesiones/iniciar").status_code == 401


def test_un_familiar_no_puede_platicar_con_cochi(cliente):
    assert cliente.post("/sesiones/iniciar", headers={"X-Demo-User": "F-ANA"}).status_code == 403


def test_otra_persona_no_puede_usar_una_platica_ajena(cliente):
    sesion_id = cliente.post("/sesiones/iniciar", headers=LUIS).json()["sesion_id"]
    ajena = cliente.post(f"/sesiones/{sesion_id}/turno", json={"texto": "Hola"}, headers={"X-Demo-User": "P-0012"})
    assert ajena.status_code == 403


def test_una_platica_terminada_ya_no_existe(cliente):
    sesion_id = cliente.post("/sesiones/iniciar", headers=LUIS).json()["sesion_id"]
    cliente.post(f"/sesiones/{sesion_id}/terminar", headers=LUIS)
    assert cliente.post(f"/sesiones/{sesion_id}/terminar", headers=LUIS).status_code == 404

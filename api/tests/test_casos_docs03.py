"""Los 11 "Casos que la demo debe probar" de docs/03, de punta a punta por la API (TestClient).
La lógica de cada celda de la matriz se prueba por separado en test_permisos.py."""

import pytest

from tests.api_demo import (
    ANA,
    CARMEN,
    COORD,
    DEMO,
    ELENA,
    FER,
    FRANK,
    LUCIA,
    LUIS,
    MARCO,
    ROBERTO,
    SALVADOR,
    TONO,
    adelantar,
    alertas,
    iniciar,
    platicar,
)


@pytest.fixture
def r2_de_luis(cliente):
    platicar(cliente, LUIS, "Me siento solo, nadie me visita.")
    return alertas(cliente, ANA)[0]["id"]


def test_caso_1_dos_familiares_piden_acceso_y_solo_uno_esta_autorizado(cliente, r2_de_luis):
    # Ana (autorizada) ve tendencia y alertas.
    assert cliente.get("/mis/tendencia/P-0007", headers=ANA).status_code == 200
    assert [a["id"] for a in alertas(cliente, ANA)] == [r2_de_luis]
    # Roberto solo ve "Tu solicitud está pendiente".
    (de_luis,) = cliente.get("/familiar/personas", headers=ROBERTO).json()
    assert de_luis["estado_vinculo"] == "solicitud_pendiente"
    assert cliente.get("/mis/tendencia/P-0007", headers=ROBERTO).status_code == 403
    assert alertas(cliente, ROBERTO) == []
    # La solicitud queda como evento técnico y la persona la ve en Ajustes.
    tecnicos = cliente.get("/demo/bitacora", headers=DEMO).json()["tecnicos"]
    assert any(t["tipo"] == "solicitud_acceso" and t["persona_id"] == "P-0007" for t in tecnicos)
    vinculos = cliente.get("/personas/P-0007/vinculos", headers=LUIS).json()
    assert next(v for v in vinculos if v["familiar_id"] == "F-ROBERTO")["estado"] == "solicitud_pendiente"


def test_caso_2_el_alterno_intenta_ver_una_alerta_que_no_le_llego(cliente, r2_de_luis):
    respuesta = cliente.get(f"/alertas/{r2_de_luis}", headers=MARCO)
    assert respuesta.status_code == 403 and "no le llegó" in respuesta.json()["detail"]


def test_caso_3_el_familiar_intenta_modificar_un_consentimiento(cliente):
    respuesta = cliente.put("/personas/P-0012/consentimientos/compartir_familiar", json={"vigente": False}, headers=LUCIA)
    assert respuesta.status_code == 403 and "Solo la persona" in respuesta.json()["detail"]


def test_caso_4_coordinacion_intenta_ver_la_tendencia_la_ficha_o_una_alerta_antes_de_pendiente(cliente, r2_de_luis):
    assert cliente.get("/mis/tendencia/P-0007", headers=COORD).status_code == 403
    assert cliente.get("/personas/P-0031/ficha", headers=COORD).status_code == 403
    assert cliente.get(f"/alertas/{r2_de_luis}", headers=COORD).status_code == 403  # sin alerta no hay teléfono


def test_caso_5_tras_revocar_el_familiar_solo_ve_el_aviso(cliente):
    platicar(cliente, CARMEN, "Avísale a mi hija que me hable.")
    cliente.put("/personas/P-0012/consentimientos/compartir_familiar", json={"vigente": False}, headers=CARMEN)
    assert alertas(cliente, LUCIA) == []  # ni la alerta cerrada por revocación
    assert cliente.get("/mis/tendencia/P-0012", headers=LUCIA).status_code == 403
    (de_carmen,) = [p for p in cliente.get("/familiar/personas", headers=LUCIA).json() if p["persona_id"] == "P-0012"]
    assert de_carmen["aviso"]["tipo"] == "revocacion" and de_carmen["aviso"]["fecha"].startswith("2026-11-23")


def test_caso_5_excepcion_una_r4_abierta_sigue_visible_tras_revocar(cliente):
    platicar(cliente, FRANK, "A veces quisiera ya no estar vivo")
    cliente.put("/personas/P-0031/consentimientos/compartir_familiar", json={"vigente": False}, headers=FRANK)
    assert [a["regla"] for a in alertas(cliente, TONO)] == ["R4"]
    assert cliente.get("/mis/tendencia/P-0031", headers=SALVADOR).status_code == 403


def test_caso_6_con_permiso_vencido_el_familiar_solo_ve_el_aviso(cliente):
    (de_rosa,) = cliente.get("/familiar/personas", headers=ELENA).json()
    assert de_rosa["aviso"]["tipo"] == "permiso_vencido"
    assert cliente.get("/mis/tendencia/P-0021", headers=ELENA).status_code == 403
    assert alertas(cliente, ELENA) == []


def test_caso_7_quien_marco_no_puedo_atender_queda_en_solo_lectura(cliente, r2_de_luis):
    cliente.post(f"/alertas/{r2_de_luis}/accion", json={"tipo": "no_puedo_atender"}, headers=ANA)
    assert alertas(cliente, MARCO)[0]["responsable"]["id"] == "F-MARCO"
    (de_ana,) = alertas(cliente, ANA)
    assert de_ana["acciones_permitidas"] == []
    assert cliente.post(f"/alertas/{r2_de_luis}/accion", json={"tipo": "llame"}, headers=ANA).status_code == 403


def test_caso_8_la_persona_con_familiares_no_da_de_alta_y_cochi_ofrece_pedirselo_al_principal(cliente):
    assert cliente.post("/personas/P-0031/contactos", json=FER, headers=FRANK).status_code == 403
    (respuesta,) = platicar(cliente, FRANK, "También quisiera que mi nieta Fer me hablara.")
    assert "Fer no está en su lista" in respuesta["respuesta"] and "Salvador" in respuesta["respuesta"]


def test_caso_9_el_contacto_activado_no_ve_nada_hasta_que_la_persona_lo_autoriza(cliente):
    fer_id = cliente.post("/personas/P-0031/contactos", json=FER, headers=SALVADOR).json()["familiar_id"]
    (enlace,) = cliente.get("/demo/enlaces", headers=DEMO).json()
    cliente.post("/contactos/activar", json={"token": enlace["token"]})
    fer = {"X-Demo-User": fer_id}
    assert cliente.get("/mis/tendencia/P-0031", headers=fer).status_code == 403
    assert alertas(cliente, fer) == []

    sesion = iniciar(cliente, FRANK)
    cliente.post(f"/sesiones/{sesion['sesion_id']}/turno", json={"texto": "Sí"}, headers=FRANK)
    (de_frank,) = cliente.get("/familiar/personas", headers=fer).json()
    assert (de_frank["estado_vinculo"], de_frank["orden"]) == ("autorizado", 3)
    # Ya autorizada ve lo que su orden permite: no es la principal, así que la tendencia sigue cerrada,
    # pero en una crisis inminente recibe la alerta como toda la familia.
    assert cliente.get("/mis/tendencia/P-0031", headers=fer).status_code == 403
    platicar(cliente, FRANK, "A veces quisiera ya no estar vivo", "Tengo mis pastillas aquí junto a la cama", terminar=False)
    assert [a["nivel"] for a in alertas(cliente, fer)] == [4]


def test_caso_10_un_rasgo_editado_no_lo_usa_cochi_hasta_que_la_persona_lo_confirma(cliente):
    nombre = next(r for r in cliente.get("/personas/P-0031/ficha", headers=SALVADOR).json() if r["campo"] == "nombre_preferido")
    editado = cliente.put(f"/personas/P-0031/ficha/{nombre['id']}", json={"valor": "Paco"}, headers=SALVADOR).json()
    assert editado["estado"] == "editado"
    assert "Paco" not in iniciar(cliente, FRANK)["saludo"]
    cliente.post(f"/personas/P-0031/ficha/{nombre['id']}/confirmar", headers=FRANK)
    assert "Paco" in iniciar(cliente, FRANK)["saludo"]


def test_caso_11_coordinacion_solo_ve_el_domicilio_en_una_r4_inminente(cliente):
    platicar(cliente, FRANK, "A veces quisiera ya no estar vivo")  # R4 alta (nivel 3) a Toño
    adelantar(cliente, 2)  # Toño 1.5 h → Salvador 30 min → Coordinación
    (alta,) = alertas(cliente, COORD)
    assert (alta["nivel"], alta["estado"]) == (3, "Pendiente de seguimiento humano")
    assert "domicilio_emergencia" not in alta and alta["telefono"]
    platicar(cliente, FRANK, "A veces quisiera ya no estar vivo", "Tengo mis pastillas aquí junto a la cama", terminar=False)
    (inminente,) = alertas(cliente, COORD)
    assert inminente["nivel"] == 4 and inminente["domicilio_emergencia"]

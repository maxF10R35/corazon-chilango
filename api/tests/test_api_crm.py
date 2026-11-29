"""P05 paso B: persona, consentimientos, vínculos, contactos (D10) y medicamentos por la API."""

from datetime import timedelta

from sqlmodel import Session, select

from app.domain import clock
from app.models import EventoTecnico, Vinculo
from app.models.enums import EstadoVinculo

CARMEN, LUIS, FRANK = ({"X-Demo-User": i} for i in ("P-0012", "P-0007", "P-0031"))
LUCIA, JORGE, ANA, ROBERTO, ELENA = ({"X-Demo-User": i} for i in ("F-LUCIA", "F-JORGE", "F-ANA", "F-ROBERTO", "F-ELENA"))
SALVADOR, TONO, DEMO = ({"X-Demo-User": i} for i in ("F-SALVADOR", "F-TONO", "DEMO"))


def vinculo(motor, persona, familiar):
    with Session(motor) as bd:
        return bd.get(Vinculo, (persona, familiar))


# --- Persona ---------------------------------------------------------------------------------------


def test_la_persona_ve_su_resumen_con_permisos_y_proximo_recordatorio(cliente):
    resumen = cliente.get("/personas/P-0012", headers=CARMEN).json()
    assert resumen["nombre"] == "Carmen" and resumen["pausa_hasta"] is None
    assert {"compartir_familiar", "medicamentos", "aviso_en_crisis"} <= set(resumen["permisos_activos"])
    assert resumen["proximo_recordatorio"]["medicamento"] == "Calcio"
    assert resumen["proximo_recordatorio"]["cuando"] == "2026-11-23T19:30:00-06:00"


def test_sin_permiso_de_recordatorios_no_hay_proximo_recordatorio(cliente):
    assert cliente.get("/personas/P-0007", headers=LUIS).json()["proximo_recordatorio"] is None


def test_un_familiar_no_ve_el_resumen_de_la_persona(cliente):
    assert cliente.get("/personas/P-0012", headers=LUCIA).status_code == 403


def test_la_pausa_es_de_maximo_14_dias(cliente):
    hasta = (clock.ahora() + timedelta(days=5)).isoformat()
    assert cliente.put("/personas/P-0012/pausa", json={"hasta": hasta}, headers=CARMEN).status_code == 200
    largo = (clock.ahora() + timedelta(days=20)).isoformat()
    assert cliente.put("/personas/P-0012/pausa", json={"hasta": largo}, headers=CARMEN).status_code == 422


# --- Consentimientos -------------------------------------------------------------------------------------


def test_la_persona_ve_sus_consentimientos_por_tipo(cliente):
    tipos = {c["tipo"]: c["vigente"] for c in cliente.get("/personas/P-0012/consentimientos", headers=CARMEN).json()}
    assert tipos["compartir_familiar"] and not tipos["ubicacion"]


def test_retirar_el_aviso_en_crisis_pide_una_segunda_confirmacion(cliente):
    ruta = "/personas/P-0012/consentimientos/aviso_en_crisis"
    sin_confirmar = cliente.put(ruta, json={"vigente": False}, headers=CARMEN)
    assert sin_confirmar.status_code == 409 and sin_confirmar.json()["detail"]["requiere"] == "confirmo_consecuencia"
    confirmado = cliente.put(ruta, json={"vigente": False, "confirmo_consecuencia": True}, headers=CARMEN)
    assert confirmado.status_code == 200 and confirmado.json()["vigente"] is False


def test_rosa_puede_volver_a_activar_su_permiso_de_compartir(cliente):
    respuesta = cliente.put("/personas/P-0021/consentimientos/compartir_familiar", json={"vigente": True}, headers={"X-Demo-User": "P-0021"})
    assert respuesta.json()["vigente"] is True
    (de_rosa,) = cliente.get("/familiar/personas", headers=ELENA).json()
    assert de_rosa["aviso"] is None


# --- Vínculos y solicitudes (escenario 5) ------------------------------------------------------------------


def test_rechazar_la_solicitud_la_deja_revocada(cliente, motor):
    cliente.put("/personas/P-0007/vinculos/F-ROBERTO", json={"decision": "rechazar"}, headers=LUIS)
    assert vinculo(motor, "P-0007", "F-ROBERTO").estado == EstadoVinculo.REVOCADO


def test_solo_la_persona_decide_sobre_sus_vinculos(cliente):
    assert cliente.put("/personas/P-0007/vinculos/F-ROBERTO", json={"decision": "aprobar"}, headers=ANA).status_code == 403


def test_una_decision_que_no_aplica_responde_409(cliente):
    assert cliente.put("/personas/P-0007/vinculos/F-ANA", json={"decision": "aprobar"}, headers=LUIS).status_code == 409


def test_un_familiar_pide_acceso_y_queda_registrado(cliente, motor):
    respuesta = cliente.post("/personas/P-0007/solicitudes", json={"parentesco": "vecina"}, headers=ELENA)
    assert respuesta.status_code == 201
    assert vinculo(motor, "P-0007", "F-ELENA").estado == EstadoVinculo.SOLICITUD_PENDIENTE
    with Session(motor) as bd:
        tipos = [e.tipo.value for e in bd.exec(select(EventoTecnico).where(EventoTecnico.persona_id == "P-0007")).all()]
    assert tipos.count("solicitud_acceso") == 2  # la de Roberto (semilla) y la de Elena


def test_quien_ya_tiene_vinculo_no_puede_volver_a_solicitar(cliente):
    assert cliente.post("/personas/P-0007/solicitudes", json={"parentesco": "hija"}, headers=ANA).status_code == 403


# --- Contactos nuevos (escenario 7, D10) ---------------------------------------------------------------------

FER = {
    "nombre_pila": "Fer",
    "parentesco": "nieta",
    "telefono": "+52 55 0000 0403",
    "correo": "fer@ejemplo.com",
    "apodos": ["Fer"],
}


def test_el_enlace_de_activacion_es_de_un_solo_uso(cliente, motor):
    cliente.post("/personas/P-0031/contactos", json=FER, headers=SALVADOR)
    (enlace,) = cliente.get("/demo/enlaces", headers=DEMO).json()
    assert cliente.post("/contactos/activar", json={"token": enlace["token"]}).status_code == 200
    assert cliente.post("/contactos/activar", json={"token": enlace["token"]}).status_code == 410


def test_el_enlace_de_activacion_caduca_a_las_72_horas(cliente):
    cliente.post("/personas/P-0031/contactos", json=FER, headers=SALVADOR)
    (enlace,) = cliente.get("/demo/enlaces", headers=DEMO).json()
    cliente.post("/demo/reloj", json={"horas": 73}, headers=DEMO)
    assert cliente.post("/contactos/activar", json={"token": enlace["token"]}).status_code == 410


def test_un_token_desconocido_es_404(cliente):
    assert cliente.post("/contactos/activar", json={"token": "no-existe"}).status_code == 404


def test_el_contacto_activado_aparece_en_la_lista_de_usuarios_de_demo(cliente):
    alta = cliente.post("/personas/P-0031/contactos", json=FER, headers=SALVADOR).json()
    (enlace,) = cliente.get("/demo/enlaces", headers=DEMO).json()
    cliente.post("/contactos/activar", json={"token": enlace["token"]})
    assert alta["familiar_id"] in {u["id"] for u in cliente.get("/auth/demo").json()}


def test_solo_el_principal_da_de_alta_contactos(cliente):
    assert cliente.post("/personas/P-0031/contactos", json=FER, headers=TONO).status_code == 403


def test_el_telefono_y_el_correo_del_contacto_deben_tener_forma(cliente):
    # P22 (#57) y P23 (CLAUDE.md regla 10): cualquier celular de 10 dígitos y cualquier correo, para probar con los del
    # equipo; la semilla y las pruebas siguen ficticias.
    corto = {**FER, "telefono": "551234567"}
    assert cliente.post("/personas/P-0031/contactos", json=corto, headers=SALVADOR).status_code == 422
    sin_forma = {**FER, "correo": "fer-sin-arroba"}
    assert cliente.post("/personas/P-0031/contactos", json=sin_forma, headers=SALVADOR).status_code == 422


# --- Medicamentos -------------------------------------------------------------------------------------------


def test_la_persona_ve_sus_medicamentos_y_confirma_una_toma(cliente):
    lista = cliente.get("/personas/P-0012/medicamentos", headers=CARMEN).json()
    assert lista["hoy"] == {"confirmadas": 0, "programadas": 2}
    calcio = next(m for m in lista["medicamentos"] if m["nombre"] == "Calcio")
    assert cliente.post(f"/personas/P-0012/medicamentos/{calcio['id']}/tomas", headers=CARMEN).status_code == 201
    assert cliente.get("/personas/P-0012/medicamentos", headers=CARMEN).json()["hoy"]["confirmadas"] == 1


def test_el_familiar_principal_ve_los_medicamentos_solo_con_permiso(cliente):
    assert cliente.get("/personas/P-0012/medicamentos", headers=LUCIA).status_code == 200
    assert cliente.get("/personas/P-0012/medicamentos", headers=JORGE).status_code == 403  # no es el principal
    assert cliente.get("/personas/P-0007/medicamentos", headers=ANA).status_code == 403  # Luis no dio permiso


def test_solo_la_persona_confirma_sus_tomas(cliente):
    lista = cliente.get("/personas/P-0012/medicamentos", headers=CARMEN).json()
    med = lista["medicamentos"][0]["id"]
    assert cliente.post(f"/personas/P-0012/medicamentos/{med}/tomas", headers=LUCIA).status_code == 403

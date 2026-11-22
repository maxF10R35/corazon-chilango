"""P05 paso B: persona, consentimientos, vínculos, contactos (D10) y medicamentos por la API."""

from datetime import timedelta

from sqlmodel import Session, select

from app.domain import clock
from app.models import Alerta, EventoTecnico, Vinculo
from app.models.enums import EstadoAlerta, EstadoVinculo, Regla

CARMEN, LUIS, FRANK = ({"X-Demo-User": i} for i in ("P-0012", "P-0007", "P-0031"))
LUCIA, JORGE, ANA, ROBERTO, ELENA = ({"X-Demo-User": i} for i in ("F-LUCIA", "F-JORGE", "F-ANA", "F-ROBERTO", "F-ELENA"))
SALVADOR, TONO, DEMO = ({"X-Demo-User": i} for i in ("F-SALVADOR", "F-TONO", "DEMO"))


def platicar(cliente, quien, *frases):
    sesion = cliente.post("/sesiones/iniciar", headers=quien).json()
    respuestas = [
        cliente.post(f"/sesiones/{sesion['sesion_id']}/turno", json={"texto": f}, headers=quien).json()
        for f in frases
    ]
    cliente.post(f"/sesiones/{sesion['sesion_id']}/terminar", headers=quien)
    return sesion, respuestas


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


def test_caso_3_el_familiar_no_puede_modificar_un_consentimiento(cliente):
    respuesta = cliente.put("/personas/P-0012/consentimientos/medicamentos", json={"vigente": False}, headers=LUCIA)
    assert respuesta.status_code == 403


def test_escenario_4_dejar_de_compartir_cierra_la_r1_y_lucia_solo_ve_el_aviso(cliente, motor):
    platicar(cliente, CARMEN, "Avísale a mi hija que me hable.")
    respuesta = cliente.put("/personas/P-0012/consentimientos/compartir_familiar", json={"vigente": False}, headers=CARMEN)
    assert respuesta.status_code == 200 and respuesta.json()["vigente"] is False
    with Session(motor) as bd:
        (r1,) = bd.exec(select(Alerta).where(Alerta.regla == Regla.R1)).all()
    assert r1.estado == EstadoAlerta.CERRADA_POR_REVOCACION
    (de_carmen,) = [p for p in cliente.get("/familiar/personas", headers=LUCIA).json() if p["persona_id"] == "P-0012"]
    assert de_carmen["aviso"]["tipo"] == "revocacion"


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


def test_caso_6_con_permiso_vencido_elena_ve_el_aviso(cliente):
    (de_rosa,) = cliente.get("/familiar/personas", headers=ELENA).json()
    assert de_rosa["aviso"]["tipo"] == "permiso_vencido" and de_rosa["aviso"]["fecha"]


# --- Vínculos y solicitudes (escenario 5) ------------------------------------------------------------------


def test_caso_1_roberto_solo_ve_que_su_solicitud_esta_pendiente(cliente):
    (de_luis,) = cliente.get("/familiar/personas", headers=ROBERTO).json()
    assert de_luis["estado_vinculo"] == "solicitud_pendiente" and de_luis["persona_id"] == "P-0007"


def test_escenario_5_luis_ve_la_solicitud_y_al_aprobarla_roberto_queda_tercero(cliente, motor):
    vinculos = cliente.get("/personas/P-0007/vinculos", headers=LUIS).json()
    assert {"familiar_id": "F-ROBERTO", "estado": "solicitud_pendiente"}.items() <= next(
        v for v in vinculos if v["familiar_id"] == "F-ROBERTO"
    ).items()
    cliente.put("/personas/P-0007/vinculos/F-ROBERTO", json={"decision": "aprobar"}, headers=LUIS)
    roberto = vinculo(motor, "P-0007", "F-ROBERTO")
    assert (roberto.estado, roberto.orden) == (EstadoVinculo.AUTORIZADO, 3)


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


def r5_de_frank(cliente, motor):
    sesion = cliente.post("/sesiones/iniciar", headers=FRANK).json()
    turno = lambda t: cliente.post(f"/sesiones/{sesion['sesion_id']}/turno", json={"texto": t}, headers=FRANK)
    turno("También quisiera que mi nieta Fer me hablara.")
    turno("Sí, por favor")
    cliente.post(f"/sesiones/{sesion['sesion_id']}/terminar", headers=FRANK)
    with Session(motor) as bd:
        return bd.exec(select(Alerta).where(Alerta.regla == Regla.R5)).one().id


def test_escenario_7_de_la_r5_al_contacto_autorizado_por_voz(cliente, motor):
    r5 = r5_de_frank(cliente, motor)

    alta = cliente.post("/personas/P-0031/contactos", json={**FER, "alerta_r5_id": r5}, headers=SALVADOR)
    assert alta.status_code == 201
    fer_id = alta.json()["familiar_id"]
    assert alta.json()["estado"] == "invitado" and "token" not in alta.json()
    with Session(motor) as bd:
        assert bd.get(Alerta, r5).estado == EstadoAlerta.ATENDIDA  # agregar al contacto atiende la R5

    (enlace,) = cliente.get("/demo/enlaces", headers=DEMO).json()
    assert enlace["familiar_id"] == fer_id and enlace["correo"] == "fer@ejemplo.com"
    activacion = cliente.post("/contactos/activar", json={"token": enlace["token"]})
    assert activacion.status_code == 200 and activacion.json()["familiar_id"] == fer_id

    fer = {"X-Demo-User": fer_id}
    (de_frank,) = cliente.get("/familiar/personas", headers=fer).json()
    assert de_frank["estado_vinculo"] == "aceptado"  # caso 9: todavía sin acceso
    assert cliente.get("/personas/P-0031/medicamentos", headers=fer).status_code == 403

    inicio = cliente.post("/sesiones/iniciar", headers=FRANK).json()
    assert "Ya quedó Fer en su lista" in inicio["saludo"] and inicio["esperando_confirmacion"]
    cliente.post(f"/sesiones/{inicio['sesion_id']}/turno", json={"texto": "Sí"}, headers=FRANK)
    nuevo = vinculo(motor, "P-0031", fer_id)
    assert (nuevo.estado, nuevo.orden) == (EstadoVinculo.AUTORIZADO, 3) and nuevo.confirmacion_verbal_en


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


def test_caso_8_la_persona_con_familiares_no_da_de_alta_por_si_misma(cliente):
    assert cliente.post("/personas/P-0031/contactos", json=FER, headers=FRANK).status_code == 403


def test_los_datos_del_contacto_deben_ser_ficticios(cliente):
    real = {**FER, "telefono": "+52 55 1234 5678"}
    assert cliente.post("/personas/P-0031/contactos", json=real, headers=SALVADOR).status_code == 422
    correo = {**FER, "correo": "fer@gmail.com"}
    assert cliente.post("/personas/P-0031/contactos", json=correo, headers=SALVADOR).status_code == 422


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

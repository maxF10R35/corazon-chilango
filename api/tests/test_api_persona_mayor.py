"""P07: lo que la app de la persona mayor necesita de la API (frases sugeridas, recordatorio con su toma, pausa
por días, pedir que agreguen a alguien desde la app y borrar el historial)."""

from app.archivos_semilla import leer_json_semilla
from tests.api_demo import CARMEN, CHELO, DEMO, FRANK, LUCIA, ROSA, SALVADOR, adelantar, alertas, iniciar, platicar


def resumen(cliente, quien, persona_id):
    return cliente.get(f"/personas/{persona_id}", headers=quien).json()


def test_iniciar_entrega_las_frases_sugeridas_del_guion(cliente):
    frases = leer_json_semilla("conversacion_guion.json")["frases_sugeridas_demo"]
    assert iniciar(cliente, CARMEN)["frases_sugeridas"] == frases
    assert iniciar(cliente, ROSA)["frases_sugeridas"] == frases  # también sin consentimiento


def test_el_recordatorio_dice_que_medicamento_es_y_si_ya_se_confirmo_hoy(cliente):
    recordatorio = resumen(cliente, CARMEN, "P-0012")["proximo_recordatorio"]
    assert (recordatorio["medicamento"], recordatorio["hora"], recordatorio["confirmada"]) == ("Calcio", "19:30", False)
    cliente.post(f"/personas/P-0012/medicamentos/{recordatorio['medicamento_id']}/tomas", headers=CARMEN)
    assert resumen(cliente, CARMEN, "P-0012")["proximo_recordatorio"]["confirmada"] is True


def test_el_recordatorio_dice_si_es_de_hoy_para_no_confirmar_la_toma_de_manana(cliente):
    assert resumen(cliente, CARMEN, "P-0012")["proximo_recordatorio"]["es_hoy"] is True
    adelantar(cliente, 11)  # 20:00: el próximo es la pastilla de mañana a las 08:00
    recordatorio = resumen(cliente, CARMEN, "P-0012")["proximo_recordatorio"]
    assert (recordatorio["hora"], recordatorio["es_hoy"], recordatorio["confirmada"]) == ("08:00", False, False)


# --- Pausa "Estoy de viaje" por días (el reloj simulado decide la fecha) -------------------------------


def test_la_pausa_por_dias_termina_con_el_reloj_simulado(cliente):
    respuesta = cliente.put("/personas/P-0012/pausa", json={"dias": 3}, headers=CARMEN)
    assert respuesta.json() == {"pausa_hasta": "2026-11-26T09:00:00-06:00"}
    assert resumen(cliente, CARMEN, "P-0012")["pausa_hasta"] == "2026-11-26T09:00:00-06:00"


def test_la_pausa_dura_de_1_a_14_dias_y_se_puede_quitar(cliente):
    for dias in (0, 15):
        assert cliente.put("/personas/P-0012/pausa", json={"dias": dias}, headers=CARMEN).status_code == 422
    cliente.put("/personas/P-0012/pausa", json={"dias": 14}, headers=CARMEN)
    assert cliente.put("/personas/P-0012/pausa", json={}, headers=CARMEN).json() == {"pausa_hasta": None}


# --- Pedir a la persona principal que agregue a alguien (R5 desde la app) -----------------------------


def test_frank_pide_desde_la_app_que_agreguen_a_fer_y_salvador_recibe_la_r5(cliente):
    respuesta = cliente.post("/personas/P-0031/solicitudes-contacto", json={"nombre": " Fer "}, headers=FRANK)
    assert respuesta.status_code == 201 and respuesta.json()["principal"] == "Salvador"
    (r5,) = [a for a in alertas(cliente, SALVADOR) if a["regla"] == "R5"]
    assert r5["contacto_solicitado"] == "Fer"


def test_no_se_pide_agregar_a_quien_ya_esta_en_la_lista(cliente):
    for nombre in ("Salvador", "Chava", "antonio"):
        respuesta = cliente.post("/personas/P-0031/solicitudes-contacto", json={"nombre": nombre}, headers=FRANK)
        assert respuesta.status_code == 409, nombre


def test_pedir_que_agreguen_necesita_compartir_y_un_familiar_autorizado(cliente):
    cuerpo = {"nombre": "Fer"}
    assert cliente.post("/personas/P-0021/solicitudes-contacto", json=cuerpo, headers=ROSA).status_code == 409
    assert cliente.post("/personas/P-0044/solicitudes-contacto", json=cuerpo, headers=CHELO).status_code == 409
    assert cliente.post("/personas/P-0031/solicitudes-contacto", json=cuerpo, headers=SALVADOR).status_code == 403
    assert cliente.post("/personas/P-0031/solicitudes-contacto", json={"nombre": " "}, headers=FRANK).status_code == 422


# --- Borrar mi historial -----------------------------------------------------------------------------


def test_borrar_el_historial_quita_las_senales_y_deja_las_alertas_y_un_evento_tecnico(cliente):
    platicar(cliente, CARMEN, "Avísale a mi hija que me hable.")
    antes = len(cliente.get("/personas/P-0012/senales", headers=CARMEN).json())
    respuesta = cliente.delete("/personas/P-0012/historial", headers=CARMEN)
    assert antes > 0 and respuesta.status_code == 200 and respuesta.json()["sesiones_borradas"] == antes
    assert cliente.get("/personas/P-0012/senales", headers=CARMEN).json() == []
    assert cliente.get("/mis/continuidad/P-0012", headers=LUCIA).json()["dias_con_platica"] == 0
    assert [a["regla"] for a in alertas(cliente, LUCIA)] == ["R1"]  # lo que hizo la familia se conserva
    tecnicos = cliente.get("/demo/bitacora", headers=DEMO).json()["tecnicos"]
    assert [t["tipo"] for t in tecnicos if t["persona_id"] == "P-0012"] == ["historial_borrado"]


def test_despues_de_borrar_r3_cuenta_desde_el_borrado(cliente):
    cliente.delete("/personas/P-0012/historial", headers=CARMEN)
    adelantar(cliente, 48)
    assert [a for a in alertas(cliente, LUCIA) if a["regla"] == "R3"] == []
    adelantar(cliente, 25)
    assert [a["regla"] for a in alertas(cliente, LUCIA)] == ["R3"]


def test_solo_la_persona_borra_su_historial(cliente):
    assert cliente.delete("/personas/P-0012/historial", headers=LUCIA).status_code == 403

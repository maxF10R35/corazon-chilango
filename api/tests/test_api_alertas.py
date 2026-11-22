"""P05 paso C: alertas por rol, acciones, apoyo humano, MIS, "Mis señales" y ficha por la API."""

import pytest

CARMEN, LUIS, FRANK = ({"X-Demo-User": i} for i in ("P-0012", "P-0007", "P-0031"))
LUCIA, JORGE, ANA, MARCO = ({"X-Demo-User": i} for i in ("F-LUCIA", "F-JORGE", "F-ANA", "F-MARCO"))
SALVADOR, TONO, COORD, DEMO = ({"X-Demo-User": i} for i in ("F-SALVADOR", "F-TONO", "C-COY01", "DEMO"))
HORA = 3600


def platicar(cliente, quien, *frases, terminar=True):
    sesion = cliente.post("/sesiones/iniciar", headers=quien).json()
    for f in frases:
        cliente.post(f"/sesiones/{sesion['sesion_id']}/turno", json={"texto": f}, headers=quien)
    if terminar:
        cliente.post(f"/sesiones/{sesion['sesion_id']}/terminar", headers=quien)


def alertas(cliente, quien):
    return cliente.get("/alertas", headers=quien).json()["alertas"]


def adelantar(cliente, horas):
    cliente.post("/demo/reloj", json={"horas": horas}, headers=DEMO)


@pytest.fixture
def r2_de_luis(cliente):
    platicar(cliente, LUIS, "Me siento solo, nadie me visita.")
    (alerta,) = alertas(cliente, ANA)
    return alerta["id"]


# --- Escenario 2 de punta a punta (Ana 6 h → Marco 5 h → Coordinación) -------------------------------------


def test_escenario_2_por_la_api(cliente, r2_de_luis):
    (de_ana,) = alertas(cliente, ANA)
    assert (de_ana["estado"], de_ana["nivel"], de_ana["responsable"]["nombre"]) == ("Notificada", 2, "Ana")
    assert de_ana["segundos_restantes"] == 6 * HORA and "abrir" in de_ana["acciones_permitidas"]
    assert alertas(cliente, MARCO) == []  # Cómo verifico: Marco no ve nada todavía

    adelantar(cliente, 6)
    (de_marco,) = alertas(cliente, MARCO)
    assert (de_marco["estado"], de_marco["responsable"]["nombre"], de_marco["segundos_restantes"]) == (
        "Sin respuesta",
        "Marco",
        5 * HORA,
    )
    assert [r["nombre"] for r in de_marco["recibieron"]] == ["Ana", "Marco"]
    assert alertas(cliente, ANA)[0]["id"] == r2_de_luis  # Ana la sigue viendo
    assert alertas(cliente, COORD) == []

    adelantar(cliente, 5)
    (de_coord,) = alertas(cliente, COORD)
    assert (de_coord["estado"], de_coord["telefono"], de_coord["persona_nombre_pila"]) == (
        "Pendiente de seguimiento humano",
        "+52 55 0000 0007",
        "Luis",
    )
    nota = "Llamé a Don Luis, platicamos; su sobrino lo visitará el sábado"
    cerrada = cliente.post(f"/alertas/{r2_de_luis}/accion", json={"tipo": "llame", "nota": nota}, headers=COORD)
    assert cerrada.status_code == 201
    assert (cerrada.json()["estado"], cerrada.json()["cerrada_por"]) == ("Atendida", "C-COY01")

    detalle = cliente.get(f"/alertas/{r2_de_luis}", headers=ANA).json()
    assert [(e["de_estado"], e["a_estado"]) for e in detalle["eventos"]] == [
        (None, "Nueva"),
        ("Nueva", "Notificada"),
        ("Notificada", "Sin respuesta"),
        ("Sin respuesta", "Pendiente de seguimiento humano"),
        ("Pendiente de seguimiento humano", "Atendida"),
    ]
    assert detalle["acciones"][0]["tipo"] == "llame"


def test_caso_2_el_alterno_no_ve_una_alerta_que_no_le_llego(cliente, r2_de_luis):
    respuesta = cliente.get(f"/alertas/{r2_de_luis}", headers=MARCO)
    assert respuesta.status_code == 403 and "no le llegó" in respuesta.json()["detail"]


def test_abrir_el_detalle_la_pone_en_revision(cliente, r2_de_luis):
    assert cliente.post(f"/alertas/{r2_de_luis}/abrir", headers=ANA).json()["estado"] == "En revisión"
    assert cliente.post(f"/alertas/{r2_de_luis}/abrir", headers=MARCO).status_code == 403


def test_caso_7_no_puedo_atender_pasa_a_marco_y_ana_queda_en_solo_lectura(cliente, r2_de_luis):
    paso = cliente.post(f"/alertas/{r2_de_luis}/accion", json={"tipo": "no_puedo_atender"}, headers=ANA)
    assert paso.json()["responsable"]["id"] == "F-MARCO"
    assert alertas(cliente, ANA)[0]["acciones_permitidas"] == []
    assert cliente.post(f"/alertas/{r2_de_luis}/accion", json={"tipo": "llame"}, headers=ANA).status_code == 403


def test_descartar_exige_el_motivo(cliente, r2_de_luis):
    assert cliente.post(f"/alertas/{r2_de_luis}/accion", json={"tipo": "descarte"}, headers=ANA).status_code == 422
    ok = cliente.post(f"/alertas/{r2_de_luis}/accion", json={"tipo": "descarte", "nota": "Ya está acompañado"}, headers=ANA)
    assert ok.json()["estado"] == "Descartada"


def test_las_acciones_de_contacto_se_registran_desde_su_pantalla(cliente, r2_de_luis):
    assert cliente.post(f"/alertas/{r2_de_luis}/accion", json={"tipo": "agregue_contacto"}, headers=ANA).status_code == 422


def test_un_intento_de_contacto_queda_registrado_sin_cambiar_el_estado(cliente, r2_de_luis):
    adelantar(cliente, 11)
    vista = cliente.post(f"/alertas/{r2_de_luis}/accion", json={"tipo": "intento_contacto", "nota": "No contestó"}, headers=COORD).json()
    assert vista["estado"] == "Pendiente de seguimiento humano" and vista["intentos"] == 1


# --- Crisis: nivel 4, domicilio y 911 (casos 11) ------------------------------------------------------------


@pytest.fixture
def inminente_de_frank(cliente):
    platicar(cliente, FRANK, "A veces quisiera ya no estar vivo", "Tengo mis pastillas aquí junto a la cama", terminar=False)
    (alerta,) = alertas(cliente, COORD)
    return alerta


def test_caso_11_coordinacion_ve_el_domicilio_solo_en_nivel_4(cliente, inminente_de_frank, r2_de_luis):
    assert inminente_de_frank["nivel"] == 4 and inminente_de_frank["domicilio_emergencia"].startswith("Calle Ficticia")
    assert inminente_de_frank["segundos_restantes"] == 15 * 60
    adelantar(cliente, 11)
    r2 = next(a for a in alertas(cliente, COORD) if a["id"] == r2_de_luis)
    assert "domicilio_emergencia" not in r2


def test_en_nivel_4_la_alerta_va_arriba_y_toda_la_familia_la_ve(cliente, inminente_de_frank):
    assert {r["nombre"] for r in inminente_de_frank["recibieron"]} == {"Antonio", "Salvador"}
    assert alertas(cliente, SALVADOR)[0]["nivel"] == 4 and alertas(cliente, TONO)[0]["nivel"] == 4


def test_solo_coordinacion_registra_la_llamada_al_911(cliente, inminente_de_frank):
    alerta_id = inminente_de_frank["id"]
    assert cliente.post(f"/alertas/{alerta_id}/accion", json={"tipo": "llamo_911"}, headers=SALVADOR).status_code == 403
    ok = cliente.post(f"/alertas/{alerta_id}/accion", json={"tipo": "llamo_911", "nota": "Se pidió ambulancia"}, headers=COORD)
    assert ok.status_code == 201 and ok.json()["estado"] == "Pendiente de seguimiento humano"


def test_el_panel_de_demo_no_usa_esta_vista(cliente):
    assert cliente.get("/alertas", headers=DEMO).status_code == 403


# --- Solicitar apoyo humano --------------------------------------------------------------------------------


def test_solicitar_apoyo_pasa_la_alerta_abierta_a_coordinacion(cliente, r2_de_luis):
    vista = cliente.post("/personas/P-0007/apoyo-humano", headers=ANA).json()
    assert (vista["estado"], vista["responsable"]["id"]) == ("Pendiente de seguimiento humano", "C-COY01")
    assert alertas(cliente, COORD)[0]["id"] == r2_de_luis


def test_sin_alerta_abierta_no_hay_a_quien_pasar(cliente):
    respuesta = cliente.post("/personas/P-0012/apoyo-humano", headers=LUCIA)
    assert respuesta.status_code == 409 and "No hay una alerta abierta" in respuesta.json()["detail"]


def test_solo_el_principal_pide_apoyo_humano(cliente, r2_de_luis):
    assert cliente.post("/personas/P-0007/apoyo-humano", headers=MARCO).status_code == 403


# --- Revocación (caso 5) -------------------------------------------------------------------------------------


def test_caso_5_tras_revocar_lucia_no_ve_alertas_ni_tendencia(cliente):
    platicar(cliente, CARMEN, "Avísale a mi hija que me hable.")
    cliente.put("/personas/P-0012/consentimientos/compartir_familiar", json={"vigente": False}, headers=CARMEN)
    assert alertas(cliente, LUCIA) == []
    assert cliente.get("/mis/tendencia/P-0012", headers=LUCIA).status_code == 403


def test_tras_revocar_quien_recibio_una_r4_la_sigue_viendo(cliente):
    platicar(cliente, FRANK, "A veces quisiera ya no estar vivo")
    cliente.put("/personas/P-0031/consentimientos/compartir_familiar", json={"vigente": False}, headers=FRANK)
    (r4,) = alertas(cliente, TONO)
    assert (r4["regla"], r4["abierta"]) == ("R4", True)
    assert cliente.get("/mis/tendencia/P-0031", headers=SALVADOR).status_code == 403


# --- MIS ------------------------------------------------------------------------------------------------


def test_escenario_1_lucia_ve_la_tendencia_de_carmen(cliente):
    platicar(cliente, CARMEN, "Amanecí tranquila, salí a caminar al jardín.")
    t = cliente.get("/mis/tendencia/P-0012", headers=LUCIA).json()
    assert t["resumen"] == {"senal": "tranquilidad", "dias": 3, "de": 7, "confianza": "media"}
    assert [d["mostrar_como"] for d in t["dias"]].count("inconcluso") == 1
    assert all("confianza" not in d for d in t["dias"])
    assert cliente.get("/mis/continuidad/P-0012", headers=LUCIA).json() == {"dias_con_platica": 6, "de": 7}


def test_la_linea_base_de_carmen_muestra_menos_dias_con_tranquilidad(cliente):
    platicar(cliente, CARMEN, "Amanecí tranquila, salí a caminar al jardín.")
    base = cliente.get("/mis/linea-base/P-0012", headers=LUCIA).json()
    cambios = {c["senal"]: c["cambio"] for c in base["cambios"]}
    assert base["disponible"] and cambios["tranquilidad"] == "menos"


def test_antes_de_14_dias_la_linea_base_no_esta_disponible(cliente):
    assert cliente.get("/mis/linea-base/P-0007", headers=ANA).json()["disponible"] is False


def test_la_platica_le_ayudo_a_frank(cliente):
    assert cliente.get("/mis/evolucion/P-0031", headers=SALVADOR).json() == {"ayudo": 1, "de": 2}


def test_caso_4_coordinacion_no_ve_la_tendencia(cliente):
    respuesta = cliente.get("/mis/tendencia/P-0007", headers=COORD)
    assert respuesta.status_code == 403 and "Coordinación no ve" in respuesta.json()["detail"]


def test_el_alterno_no_ve_la_tendencia_pero_la_persona_si_ve_la_suya(cliente):
    assert cliente.get("/mis/tendencia/P-0012", headers=JORGE).status_code == 403
    assert cliente.get("/mis/tendencia/P-0012", headers=CARMEN).status_code == 200


def test_pendientes_del_responsable(cliente, r2_de_luis):
    assert cliente.get("/mis/pendientes", headers=ANA).json() == {"pendientes": 1, "alertas": [r2_de_luis]}
    assert cliente.get("/mis/pendientes", headers=MARCO).json()["pendientes"] == 0


# --- Mis señales y ficha (D11, solo lo confirmado) --------------------------------------------------------------


def test_no_era_asi_saca_la_senal_de_la_tendencia(cliente):
    senales = cliente.get("/personas/P-0012/senales", headers=CARMEN).json()
    ultima_tranquila = next(s for s in senales if s["senal"] == "tranquilidad")
    cliente.put(f"/personas/P-0012/senales/{ultima_tranquila['sesion_id']}/no-era-asi", headers=CARMEN)
    t = cliente.get("/mis/tendencia/P-0012", headers=LUCIA).json()
    tranquilos = [d for d in t["dias"] if d["senal"] == "tranquilidad"]
    assert len(tranquilos) == 1  # de 2 días de tranquilidad en la semana, queda 1
    assert cliente.put(f"/personas/P-0012/senales/{ultima_tranquila['sesion_id']}/no-era-asi", headers=LUCIA).status_code == 403


def test_la_ficha_la_ven_la_persona_y_el_principal_pero_no_coordinacion_ni_el_alterno(cliente):
    assert len(cliente.get("/personas/P-0031/ficha", headers=FRANK).json()) == 7
    assert len(cliente.get("/personas/P-0031/ficha", headers=SALVADOR).json()) == 7
    assert cliente.get("/personas/P-0031/ficha", headers=COORD).status_code == 403
    assert cliente.get("/personas/P-0031/ficha", headers=TONO).status_code == 403


def test_caso_10_el_familiar_edita_y_solo_la_persona_confirma(cliente):
    rasgo = next(r for r in cliente.get("/personas/P-0031/ficha", headers=SALVADOR).json() if r["campo"] == "estilo")
    editado = cliente.put(
        f"/personas/P-0031/ficha/{rasgo['id']}", json={"valor": "le gusta bromear y que le hablen derecho"}, headers=SALVADOR
    ).json()
    assert (editado["estado"], editado["editado_por"]) == ("editado", "F-SALVADOR")
    assert cliente.post(f"/personas/P-0031/ficha/{rasgo['id']}/confirmar", headers=SALVADOR).status_code == 403
    confirmado = cliente.post(f"/personas/P-0031/ficha/{rasgo['id']}/confirmar", headers=FRANK).json()
    assert confirmado["estado"] == "confirmado" and confirmado["confirmado_en"]


def test_la_persona_puede_borrar_cualquier_rasgo(cliente):
    rasgo = cliente.get("/personas/P-0031/ficha", headers=FRANK).json()[0]
    assert cliente.delete(f"/personas/P-0031/ficha/{rasgo['id']}", headers=FRANK).status_code == 204
    assert len(cliente.get("/personas/P-0031/ficha", headers=FRANK).json()) == 6

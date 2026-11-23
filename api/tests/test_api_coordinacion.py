"""P09 paso A: perfil y horario de Coordinación, lo que Coordinación nunca ve, y la bitácora del Panel de demo
con las pláticas (sin texto) y el nombre de quien hizo cada cambio."""

import pytest

from tests.api_demo import ANA, CARMEN, COORD, DEMO, FER, LUIS, SALVADOR, adelantar, alertas, platicar

HORARIO_DEL_EQUIPO = [
    {"dia": 1, "desde": "09:00", "hasta": "18:00"},
    {"dia": 2, "desde": "09:00", "hasta": "18:00"},
    {"dia": 3, "desde": "09:00", "hasta": "18:00"},
    {"dia": 4, "desde": "09:00", "hasta": "18:00"},
    {"dia": 5, "desde": "09:00", "hasta": "18:00"},
    {"dia": 6, "desde": "10:00", "hasta": "15:00"},
    {"dia": 7, "desde": None, "hasta": None},
]


def llevar_r2_de_luis_a_coordinacion(cliente) -> int:
    """Escenario 2: Ana 6 h → Marco 5 h → Coordinación (lunes 20:00)."""
    platicar(cliente, LUIS, "Me siento solo, nadie me visita.")
    (alerta,) = alertas(cliente, ANA)
    adelantar(cliente, 6)
    adelantar(cliente, 5)
    return alerta["id"]


# --- Perfil y horario --------------------------------------------------------------------------------------


def test_coordinacion_ve_su_horario_dentro_del_horario(cliente):
    perfil = cliente.get("/coordinacion", headers=COORD).json()
    assert perfil == {
        "id": "C-COY01",
        "nombre": "Coordinación piloto Coyoacán",
        "horario": HORARIO_DEL_EQUIPO,
        "en_horario": True,  # el reloj empieza el lunes a las 9:00
        "abre_en": None,
    }


def test_fuera_de_horario_dice_cuando_abre_y_no_cambia_los_plazos(cliente):
    alerta_id = llevar_r2_de_luis_a_coordinacion(cliente)
    perfil = cliente.get("/coordinacion", headers=COORD).json()
    assert (perfil["en_horario"], perfil["abre_en"]) == (False, "2026-11-24T09:00:00-06:00")
    # Solo se informa (decisión del equipo en P09): el plazo de Coordinación sigue igual.
    (pendiente,) = alertas(cliente, COORD)
    assert (pendiente["id"], pendiente["estado"]) == (alerta_id, "Pendiente de seguimiento humano")
    assert pendiente["segundos_restantes"] == 4 * 3600


@pytest.mark.parametrize("quien", [CARMEN, ANA, DEMO])
def test_solo_coordinacion_consulta_su_perfil(cliente, quien):
    assert cliente.get("/coordinacion", headers=quien).status_code == 403


def test_sin_usuario_no_hay_perfil(cliente):
    assert cliente.get("/coordinacion").status_code == 401


# --- Lo que Coordinación nunca ve (docs/03, caso 4) ---------------------------------------------------------

SENALES_DE_LUIS = [
    "/mis/tendencia/P-0007",
    "/mis/continuidad/P-0007",
    "/mis/linea-base/P-0007",
    "/mis/evolucion/P-0007",
    "/personas/P-0007",
    "/personas/P-0007/senales",
    "/personas/P-0007/ficha",
    "/personas/P-0007/medicamentos",
    "/personas/P-0007/consentimientos",
]


@pytest.mark.parametrize("ruta", SENALES_DE_LUIS)
def test_coordinacion_no_ve_senales_ni_ficha_aunque_tenga_la_alerta(cliente, ruta):
    llevar_r2_de_luis_a_coordinacion(cliente)
    (pendiente,) = alertas(cliente, COORD)
    assert pendiente["telefono"] == "+52 55 0000 0007"  # la alerta sí, con teléfono
    assert cliente.get(ruta, headers=COORD).status_code == 403


# --- Bitácora del Panel de demo ------------------------------------------------------------------------------

CAMPOS_DE_SESION = {
    "fecha",
    "persona_id",
    "persona_alias",
    "duracion_seg",
    "consentimiento_aplicado",
    "etiqueta",
    "confianza",
    "subsenales",
    "senal_apertura",
    "senal_cierre",
    "hubo_malestar_fisico",
    "version_clasificador",
    "experimental",
    "corregida_por_persona",
    "regla_alerta",
    "alerta_id",
}


def test_la_bitacora_muestra_la_platica_de_carmen_sin_texto(cliente):
    """Escenario 1, paso 6: etiqueta, confianza y versión, `regla_alerta = 0` y sin texto."""
    antes = len(cliente.get("/demo/bitacora", headers=DEMO).json()["sesiones"])
    platicar(cliente, CARMEN, "Amanecí tranquila, salí a caminar al jardín.")
    sesiones = cliente.get("/demo/bitacora", headers=DEMO).json()["sesiones"]
    assert len(sesiones) == antes + 1
    ultima = sesiones[-1]
    assert set(ultima) == CAMPOS_DE_SESION
    assert (ultima["persona_id"], ultima["persona_alias"]) == ("P-0012", "Doña Carmen")
    assert (ultima["etiqueta"], ultima["regla_alerta"], ultima["alerta_id"]) == ("tranquilidad", "0", None)
    assert ultima["experimental"] is True and ultima["consentimiento_aplicado"] is True
    assert ultima["version_clasificador"] and ultima["fecha"] == "2026-11-23T09:00:00-06:00"


def test_la_bitacora_trae_las_platicas_sembradas_en_orden(cliente):
    sesiones = cliente.get("/demo/bitacora", headers=DEMO).json()["sesiones"]
    assert len(sesiones) == 26
    assert [s["fecha"] for s in sesiones] == sorted(s["fecha"] for s in sesiones)


def test_la_platica_de_luis_queda_ligada_a_su_alerta(cliente):
    alerta_id = llevar_r2_de_luis_a_coordinacion(cliente)
    ultima = cliente.get("/demo/bitacora", headers=DEMO).json()["sesiones"][-1]
    assert (ultima["persona_id"], ultima["regla_alerta"], ultima["alerta_id"]) == ("P-0007", "R2", alerta_id)


def test_cada_evento_de_la_bitacora_dice_quien_lo_hizo(cliente):
    alerta_id = llevar_r2_de_luis_a_coordinacion(cliente)
    cliente.post(f"/alertas/{alerta_id}/accion", json={"tipo": "llame", "nota": "Llamé a Don Luis."}, headers=COORD)
    eventos = cliente.get("/demo/bitacora", headers=DEMO).json()["alertas"]
    assert all(e["persona_alias"] == "Don Luis" for e in eventos)
    quienes = [(e["a_estado"], e["actor_tipo"], e["actor_nombre"]) for e in eventos]
    assert quienes == [
        ("Nueva", "sistema", None),
        ("Notificada", "sistema", None),
        ("Sin respuesta", "sistema", None),
        ("Pendiente de seguimiento humano", "sistema", None),
        ("Atendida", "coordinacion", None),
    ]


# --- Enlaces de activación del Panel (P09 paso C) -------------------------------------------------------------


def test_los_enlaces_dicen_para_quien_son_y_si_ya_se_usaron(cliente):
    assert cliente.post("/personas/P-0031/contactos", json=FER, headers=SALVADOR).status_code == 201
    (enlace,) = cliente.get("/demo/enlaces", headers=DEMO).json()
    assert set(enlace) == {"familiar_id", "nombre_pila", "parentesco", "persona_alias", "correo", "token", "enlace", "estado"}
    assert (enlace["nombre_pila"], enlace["parentesco"], enlace["persona_alias"]) == ("Fer", "nieta", "Don Frank")
    assert (enlace["correo"], enlace["estado"]) == ("fer@ejemplo.com", "sin_usar")

    assert cliente.post("/contactos/activar", json={"token": enlace["token"]}).status_code == 200
    (usado,) = cliente.get("/demo/enlaces", headers=DEMO).json()
    assert usado["estado"] == "usado"


def test_un_enlace_sin_usar_vence_a_las_72_horas(cliente):
    cliente.post("/personas/P-0031/contactos", json=FER, headers=SALVADOR)
    adelantar(cliente, 71)
    assert cliente.get("/demo/enlaces", headers=DEMO).json()[0]["estado"] == "sin_usar"
    adelantar(cliente, 1)
    assert cliente.get("/demo/enlaces", headers=DEMO).json()[0]["estado"] == "vencido"


def test_los_eventos_tecnicos_dicen_de_quien_son(cliente):
    tecnicos = cliente.get("/demo/bitacora", headers=DEMO).json()["tecnicos"]
    assert [(t["persona_id"], t["persona_alias"], t["tipo"]) for t in tecnicos] == [("P-0007", "Don Luis", "solicitud_acceso")]

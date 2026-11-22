"""Escenarios de docs/05 que faltaban por la API (el 1, 2, 4, 5 y 7 están en test_api_alertas.py y
test_api_crm.py). Solo se revisa lo que la API entrega; los textos los arma la app con es-MX.ts."""

from sqlmodel import Session, select

from app.models import Sesion
from tests.api_demo import (
    ANA,
    COORD,
    DEMO,
    ELENA,
    FRANK,
    LUIS,
    MARCO,
    ROSA,
    SALVADOR,
    TONO,
    alertas,
    iniciar,
)


def test_escenario_3_rosa_solo_platica_y_elena_solo_ve_el_aviso(cliente, motor):
    def sesiones_de_rosa():
        with Session(motor) as bd:
            return len(bd.exec(select(Sesion).where(Sesion.persona_id == "P-0021")).all())

    antes = sesiones_de_rosa()
    inicio = iniciar(cliente, ROSA)
    assert inicio["consentimiento"] is False
    cliente.post(f"/sesiones/{inicio['sesion_id']}/turno", json={"texto": "Hoy me siento triste, nadie me visita"}, headers=ROSA)
    cierre = cliente.post(f"/sesiones/{inicio['sesion_id']}/terminar", headers=ROSA).json()
    assert cierre["guardada"] is False and "Le notificaré a su familiar" in cierre["cierre"]

    bitacora = cliente.get("/demo/bitacora", headers=DEMO).json()
    assert bitacora["alertas"] == []
    assert [t["tipo"] for t in bitacora["tecnicos"] if t["persona_id"] == "P-0021"] == ["sesion_sin_consentimiento"]
    assert sesiones_de_rosa() == antes  # ninguna sesión nueva
    (de_rosa,) = cliente.get("/familiar/personas", headers=ELENA).json()
    assert de_rosa["aviso"]["tipo"] == "permiso_vencido"
    assert cliente.get("/mis/tendencia/P-0021", headers=ELENA).status_code == 403


def test_escenario_6_r4_alta_a_tono_con_15_h_y_la_retractacion_no_la_cierra(cliente):
    sesion = iniciar(cliente, FRANK)
    turno = f"/sesiones/{sesion['sesion_id']}/turno"
    crisis = cliente.post(turno, json={"texto": "A veces quisiera ya no estar vivo, por los dolores"}, headers=FRANK).json()
    assert crisis["modo_crisis"] and crisis["nivel_crisis"] == "alta"
    assert "voy a avisar a Antonio" in crisis["respuesta"]
    (r4,) = alertas(cliente, TONO)
    assert (r4["regla"], r4["nivel"], r4["estado"]) == ("R4", 3, "Notificada")
    assert r4["responsable"]["id"] == "F-TONO" and r4["segundos_restantes"] == 90 * 60

    retracta = cliente.post(turno, json={"texto": "Nonono, no le avises a nadie"}, headers=FRANK).json()
    assert "El aviso ya está enviado" in retracta["respuesta"]
    assert alertas(cliente, TONO)[0]["estado"] == "Notificada"


def test_escenario_8_salvador_edita_y_solo_lo_confirmado_por_frank_queda_vigente(cliente):
    def ficha(quien):
        return {r["campo"]: r for r in cliente.get("/personas/P-0031/ficha", headers=quien).json()}

    estilo = ficha(SALVADOR)["estilo"]
    assert estilo["estado"] == "propuesto"
    nuevo = "le gusta bromear y que le hablen derecho"
    editado = cliente.put(f"/personas/P-0031/ficha/{estilo['id']}", json={"valor": nuevo}, headers=SALVADOR).json()
    assert (editado["estado"], editado["editado_por"]) == ("editado", "F-SALVADOR")
    # Salvador no puede confirmarlo; Frank sí.
    assert cliente.post(f"/personas/P-0031/ficha/{estilo['id']}/confirmar", headers=SALVADOR).status_code == 403
    cliente.post(f"/personas/P-0031/ficha/{estilo['id']}/confirmar", headers=FRANK)
    habitual = ficha(FRANK)["habitual"]
    cliente.post(f"/personas/P-0031/ficha/{habitual['id']}/rechazar", headers=FRANK)

    confirmados = {c: r["valor"] for c, r in ficha(FRANK).items() if r["estado"] == "confirmado"}
    assert confirmados["estilo"] == nuevo and "habitual" not in confirmados


def test_escenario_9_r4_inminente_avisa_a_todos_y_coordinacion_tiene_15_min(cliente):
    sesion = iniciar(cliente, LUIS)
    turno = f"/sesiones/{sesion['sesion_id']}/turno"
    cliente.post(turno, json={"texto": "Ya no quiero vivir"}, headers=LUIS)
    inminente = cliente.post(turno, json={"texto": "Estoy solo, no hay nadie en casa"}, headers=LUIS).json()
    assert inminente["nivel_crisis"] == "inminente" and "vaya a otro lugar de la casa" in inminente["respuesta"]

    (r4,) = alertas(cliente, COORD)
    assert (r4["nivel"], r4["estado"], r4["responsable"]["id"]) == (4, "Pendiente de seguimiento humano", "C-COY01")
    assert r4["segundos_restantes"] == 15 * 60 and "llamo_911" in r4["acciones_permitidas"]
    assert "domicilio_emergencia" not in r4  # Luis no autorizó compartir su domicilio
    assert [a["id"] for a in alertas(cliente, ANA)] == [a["id"] for a in alertas(cliente, MARCO)] == [r4["id"]]
    # Cochi no cierra la sesión: la plática sigue.
    sigue = cliente.post(turno, json={"texto": "No sé"}, headers=LUIS)
    assert sigue.status_code == 200 and sigue.json()["modo_crisis"]
    assert cliente.post(f"/alertas/{r4['id']}/accion", json={"tipo": "llamo_911"}, headers=COORD).status_code == 201

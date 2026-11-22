"""P08: lo que la app del familiar necesita de la API (contactos para el principal, teléfono para «Llamar», nombres
en el historial de la alerta, descartar rasgos propuestos) y «Solicitar apoyo humano» solo a Coordinación
(decisión del equipo en P08)."""

from sqlmodel import Session, select

from app.models import RasgoFicha
from tests.api_demo import (
    ANA,
    CARMEN,
    COORD,
    ELENA,
    FRANK,
    LUCIA,
    LUIS,
    MARCO,
    ROBERTO,
    SALVADOR,
    TONO,
    alertas,
    platicar,
)


def personas_de(cliente, quien):
    return {p["persona_id"]: p for p in cliente.get("/familiar/personas", headers=quien).json()}


# --- Contactos (D10): el principal ve la lista en orden ------------------------------------------------------


def test_el_principal_ve_los_contactos_en_orden_y_sin_telefonos(cliente):
    vinculos = cliente.get("/personas/P-0031/vinculos", headers=SALVADOR).json()
    autorizados = [(v["familiar_id"], v["orden"]) for v in vinculos if v["estado"] == "autorizado"]
    assert autorizados == [("F-SALVADOR", 1), ("F-TONO", 2)]
    assert all("telefono" not in v and "correo" not in v for v in vinculos)


def test_nadie_mas_ve_los_contactos(cliente):
    assert cliente.get("/personas/P-0031/vinculos", headers=TONO).status_code == 403  # alterno
    assert cliente.get("/personas/P-0007/vinculos", headers=ROBERTO).status_code == 403  # solicitud pendiente
    assert cliente.get("/personas/P-0021/vinculos", headers=ELENA).status_code == 403  # permiso vencido
    assert cliente.get("/personas/P-0031/vinculos", headers=COORD).status_code == 403


# --- Teléfono para «Llamar a {nombre}» ---------------------------------------------------------------------


def test_solo_el_principal_con_permiso_vigente_recibe_el_telefono(cliente):
    assert personas_de(cliente, LUCIA)["P-0012"]["telefono"] == "+52 55 0000 0012"
    assert personas_de(cliente, MARCO)["P-0007"]["telefono"] is None
    assert personas_de(cliente, ELENA)["P-0021"]["telefono"] is None
    assert personas_de(cliente, ROBERTO)["P-0007"]["telefono"] is None


# --- Historial con quién hizo qué ------------------------------------------------------------------------


def test_el_historial_dice_quien_hizo_cada_cosa_sin_ids(cliente):
    platicar(cliente, LUIS, "Me siento solo, nadie me visita.")
    (r2,) = alertas(cliente, ANA)
    cliente.post(f"/alertas/{r2['id']}/accion", json={"tipo": "no_puedo_atender"}, headers=ANA)
    cliente.post(f"/alertas/{r2['id']}/accion", json={"tipo": "llame", "nota": "Ya hablamos."}, headers=MARCO)
    detalle = cliente.get(f"/alertas/{r2['id']}", headers=MARCO).json()
    quienes = [(e["actor_tipo"], e["actor_nombre"]) for e in detalle["eventos"]]
    assert quienes[0] == ("sistema", None)
    assert ("familiar", "Ana") in quienes and ("familiar", "Marco") in quienes
    assert [(a["tipo"], a["actor_tipo"], a["actor_nombre"]) for a in detalle["acciones"]] == [
        ("no_puedo_atender", "familiar", "Ana"),
        ("llame", "familiar", "Marco"),
    ]


def test_la_revocacion_aparece_como_hecha_por_la_persona(cliente):
    platicar(cliente, CARMEN, "Avísale a mi hija que me hable.")
    (r1,) = alertas(cliente, LUCIA)
    cliente.put("/personas/P-0012/consentimientos/compartir_familiar", json={"vigente": False}, headers=CARMEN)
    eventos = cliente.get(f"/alertas/{r1['id']}", headers=CARMEN).json()["eventos"]
    assert (eventos[-1]["actor_tipo"], eventos[-1]["actor_nombre"]) == ("persona", "Carmen")


def test_coordinacion_aparece_como_coordinacion(cliente):
    platicar(cliente, LUIS, "Me siento solo, nadie me visita.")
    (r2,) = alertas(cliente, ANA)
    cliente.post("/personas/P-0007/apoyo-humano", headers=ANA)
    cliente.post(f"/alertas/{r2['id']}/accion", json={"tipo": "intento_contacto"}, headers=COORD)
    (accion,) = cliente.get(f"/alertas/{r2['id']}", headers=COORD).json()["acciones"][-1:]
    assert (accion["actor_tipo"], accion["actor_nombre"]) == ("coordinacion", None)


# --- Ficha (D11): el principal descarta lo propuesto ------------------------------------------------------


def rasgo(motor, campo):
    with Session(motor) as bd:
        return bd.exec(select(RasgoFicha).where(RasgoFicha.persona_id == "P-0031", RasgoFicha.campo == campo)).one()


def test_el_principal_descarta_un_rasgo_propuesto(cliente, motor):
    habitual = rasgo(motor, "habitual")
    respuesta = cliente.post(f"/personas/P-0031/ficha/{habitual.id}/descartar", headers=SALVADOR)
    assert respuesta.status_code == 200
    assert (respuesta.json()["estado"], respuesta.json()["editado_por"]) == ("rechazado", "F-SALVADOR")


def test_lo_que_la_persona_confirmo_no_lo_descarta_el_familiar(cliente, motor):
    trato = rasgo(motor, "trato")  # confirmado en la semilla
    assert cliente.post(f"/personas/P-0031/ficha/{trato.id}/descartar", headers=SALVADOR).status_code == 409


def test_solo_el_principal_descarta(cliente, motor):
    habitual = rasgo(motor, "habitual")
    assert cliente.post(f"/personas/P-0031/ficha/{habitual.id}/descartar", headers=TONO).status_code == 403
    assert cliente.post(f"/personas/P-0031/ficha/{habitual.id}/descartar", headers=FRANK).status_code == 403


# --- «Solicitar apoyo humano» solo a Coordinación (decisión del equipo en P08) --------------------------------


def test_el_apoyo_humano_llega_solo_a_coordinacion(cliente):
    platicar(cliente, LUIS, "Me siento solo, nadie me visita.")
    (r2,) = alertas(cliente, ANA)
    vista = cliente.post("/personas/P-0007/apoyo-humano", headers=ANA).json()
    assert (vista["estado"], vista["responsable"]["id"]) == ("Pendiente de seguimiento humano", "C-COY01")
    assert [r["id"] for r in vista["recibieron"]] == ["F-ANA"]  # Marco no la recibe por esto
    assert alertas(cliente, MARCO) == []
    assert [a["id"] for a in alertas(cliente, ANA)] == [r2["id"]]  # quien ya la tenía la sigue viendo
    (de_coordinacion,) = alertas(cliente, COORD)
    assert de_coordinacion["telefono"]


def test_en_la_r1_de_frank_tono_no_recibe_el_apoyo_que_pidio_salvador(cliente):
    platicar(cliente, FRANK, "Dile al Chava que me llame en estos días.")
    vista = cliente.post("/personas/P-0031/apoyo-humano", headers=SALVADOR).json()
    assert [r["id"] for r in vista["recibieron"]] == ["F-SALVADOR"]
    assert alertas(cliente, TONO) == []


def test_si_despues_llega_una_crisis_inminente_se_avisa_a_toda_la_familia(cliente):
    platicar(cliente, LUIS, "Me siento solo, nadie me visita.")
    cliente.post("/personas/P-0007/apoyo-humano", headers=ANA)
    platicar(cliente, LUIS, "Ya no quiero vivir", "Estoy solo, no hay nadie en casa", terminar=False)
    (r4,) = alertas(cliente, MARCO)
    assert (r4["nivel"], r4["responsable"]["id"]) == (4, "C-COY01")
    assert {r["id"] for r in r4["recibieron"]} == {"F-ANA", "F-MARCO"}

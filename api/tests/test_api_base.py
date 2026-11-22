"""P05 paso A: usuario actual, panel de demo (reloj, bitácora, reinicio) y revisión del reloj guardada."""

from sqlmodel import Session, select

from app.models import Alerta, EventoAlerta
from app.models.enums import EstadoAlerta, Regla

DEMO = {"X-Demo-User": "DEMO"}
LUIS = {"X-Demo-User": "P-0007"}


def crear_r2_de_luis(cliente):
    sesion_id = cliente.post("/sesiones/iniciar", headers=LUIS).json()["sesion_id"]
    cliente.post(f"/sesiones/{sesion_id}/turno", json={"texto": "Me siento solo, nadie me visita."}, headers=LUIS)
    cliente.post(f"/sesiones/{sesion_id}/terminar", headers=LUIS)


def alertas(motor):
    with Session(motor) as bd:
        return bd.exec(select(Alerta)).all()


# --- Usuarios de demo ---------------------------------------------------------------------------------


def test_la_lista_de_usuarios_se_ve_sin_encabezado_en_auth_demo_y_en_demo_usuarios(cliente):
    auth = cliente.get("/auth/demo")
    assert auth.status_code == 200
    assert auth.json() == cliente.get("/demo/usuarios").json()


def test_sin_usuario_es_401_y_con_un_usuario_desconocido_tambien(cliente):
    assert cliente.post("/demo/reset").status_code == 401
    assert cliente.post("/demo/reset", headers={"X-Demo-User": "X-999"}).status_code == 401


def test_solo_el_usuario_demo_reinicia_los_datos(cliente):
    respuesta = cliente.post("/demo/reset", headers={"X-Demo-User": "F-ANA"})
    assert respuesta.status_code == 403
    assert "No tiene permiso" in respuesta.json()["detail"]
    assert cliente.post("/demo/reset", headers=DEMO).status_code == 200


# --- Reloj simulado -----------------------------------------------------------------------------------


def test_el_reloj_arranca_en_el_inicio_de_la_demo(cliente):
    assert cliente.get("/demo/reloj", headers=DEMO).json() == {"ahora": "2026-11-23T09:00:00-06:00"}


def test_adelantar_el_reloj_aplica_los_vencimientos_y_los_guarda(cliente, motor):
    crear_r2_de_luis(cliente)
    respuesta = cliente.post("/demo/reloj", json={"horas": 6}, headers=DEMO)
    assert respuesta.json()["ahora"] == "2026-11-23T15:00:00-06:00"
    assert respuesta.json()["eventos_aplicados"] == 1
    (r2,) = alertas(motor)
    assert (r2.estado, r2.responsable_id) == (EstadoAlerta.SIN_RESPUESTA, "F-MARCO")


def test_el_reloj_no_se_puede_atrasar(cliente):
    assert cliente.post("/demo/reloj", json={"horas": -1}, headers=DEMO).status_code == 422


def test_ir_al_proximo_vencimiento_salta_a_la_hora_exacta(cliente, motor):
    crear_r2_de_luis(cliente)  # R2 creada a las 09:00 con Ana, nivel 2 → vence a las 15:00
    respuesta = cliente.post("/demo/reloj/proximo-vencimiento", headers=DEMO)
    assert respuesta.json()["ahora"] == "2026-11-23T15:00:00-06:00"
    assert alertas(motor)[0].estado == EstadoAlerta.SIN_RESPUESTA


def test_sin_vencimientos_pendientes_el_salto_responde_409(cliente):
    respuesta = cliente.post("/demo/reloj/proximo-vencimiento", headers=DEMO)
    assert respuesta.status_code == 409 and "vencimientos" in respuesta.json()["detail"]


def test_adelantar_tres_dias_crea_las_r3_y_sus_eventos_quedan_ligados(cliente, motor):
    cliente.post("/demo/reloj", json={"horas": 72}, headers=DEMO)
    r3 = [a for a in alertas(motor) if a.regla == Regla.R3]
    assert {a.persona_id for a in r3} == {"P-0012", "P-0007", "P-0031"}  # Rosa no tiene permiso vigente
    with Session(motor) as bd:
        eventos = bd.exec(select(EventoAlerta)).all()
    assert eventos and all(e.alerta_id is not None for e in eventos)


# --- Bitácora -------------------------------------------------------------------------------------------


def test_la_bitacora_muestra_los_eventos_en_orden_y_solo_a_demo(cliente):
    crear_r2_de_luis(cliente)
    cliente.post("/demo/reloj", json={"horas": 6}, headers=DEMO)
    bitacora = cliente.get("/demo/bitacora", headers=DEMO).json()
    pasos = [(e["de_estado"], e["a_estado"]) for e in bitacora["alertas"]]
    assert pasos == [(None, "Nueva"), ("Nueva", "Notificada"), ("Notificada", "Sin respuesta")]
    assert {e["tipo"] for e in bitacora["tecnicos"]} == {"solicitud_acceso"}
    assert cliente.get("/demo/bitacora", headers={"X-Demo-User": "F-ANA"}).status_code == 403


def test_reiniciar_la_demo_olvida_las_platicas_en_curso(cliente):
    sesion_id = cliente.post("/sesiones/iniciar", headers=LUIS).json()["sesion_id"]
    cliente.post("/demo/reset", headers=DEMO)
    assert cliente.post(f"/sesiones/{sesion_id}/turno", json={"texto": "Hola"}, headers=LUIS).status_code == 404

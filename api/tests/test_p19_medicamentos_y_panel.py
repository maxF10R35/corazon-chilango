"""P19: medicamentos (alta, propuesta del familiar con confirmación de la persona, sin dosis; docs/03 caso 15), series
del panel y «Eventos de {nombre}» (solo el principal, sin texto; caso 16) y la migración de columnas al arrancar."""

import pytest
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, select

from app.config import get_settings
from app.db import migrar
from app.domain.clave_admin import generar_hash
from app.domain.eventos import TIPOS
from app.models import Medicamento, TomaMedicamento
from app.servicios import administracion

from .api_demo import ANA, CARMEN, COORD, DEMO, LUCIA, LUIS, MARCO, adelantar, platicar

JORGE = {"X-Demo-User": "F-JORGE"}
MEDS = "/personas/P-0012/medicamentos"


def lista(cliente, quien=CARMEN):
    return cliente.get(MEDS, headers=quien).json()


# --- Medicamentos --------------------------------------------------------------------------------------------------


def test_la_persona_agrega_un_medicamento_y_queda_activo(cliente):
    r = cliente.post(MEDS, json={"nombre": "  Losartán ", "hora": "07:15"}, headers=CARMEN)
    assert r.status_code == 201
    assert r.json() | {"id": 0} == {"id": 0, "nombre": "Losartán", "hora": "07:15", "activo": True, "estado": "activo", "propuesto_por": None}
    datos = lista(cliente)
    assert [m["nombre"] for m in datos["medicamentos"]] == ["Losartán", "Pastilla de la presión", "Calcio"]  # por hora
    assert datos["hoy"]["programadas"] == 3


@pytest.mark.parametrize("nombre", ["Losartán 50 mg", "Paracetamol 500mg", "2 tabletas de calcio", "Insulina 10 unidades"])
def test_sin_dosis(cliente, nombre):
    r = cliente.post(MEDS, json={"nombre": nombre, "hora": "08:00"}, headers=CARMEN)
    assert r.status_code == 422
    assert r.json()["detail"]["motivo"] == "dosis" and r.json()["detail"]["campos"] == ["nombre"]


@pytest.mark.parametrize("nombre", ["Vitamina B12", "Omega 3"])
def test_un_numero_que_no_es_dosis_si_se_permite(cliente, nombre):
    assert cliente.post(MEDS, json={"nombre": nombre, "hora": "08:00"}, headers=CARMEN).status_code == 201


def test_la_hora_debe_ser_valida(cliente):
    assert cliente.post(MEDS, json={"nombre": "Calcio", "hora": "25:00"}, headers=CARMEN).status_code == 422


def test_el_principal_propone_y_solo_cuenta_cuando_ella_confirma(cliente):
    r = cliente.post(MEDS, json={"nombre": "Metformina", "hora": "14:00"}, headers=LUCIA)
    assert r.status_code == 201 and r.json()["estado"] == "propuesto" and r.json()["propuesto_por"] == "Lucía"
    propuesta = r.json()["id"]
    assert lista(cliente)["hoy"]["programadas"] == 2  # todavía no avisa ni cuenta
    assert {m["estado"] for m in lista(cliente, LUCIA)["medicamentos"]} == {"activo", "propuesto"}

    # Solo ella decide (regla 5c).
    assert cliente.post(f"{MEDS}/{propuesta}/confirmar", headers=LUCIA).status_code == 403
    confirmado = cliente.post(f"{MEDS}/{propuesta}/confirmar", headers=CARMEN)
    assert confirmado.status_code == 200 and confirmado.json()["estado"] == "activo"
    assert lista(cliente)["hoy"]["programadas"] == 3
    assert cliente.post(f"{MEDS}/{propuesta}/confirmar", headers=CARMEN).status_code == 409  # ya estaba decidido


def test_si_ella_rechaza_la_propuesta_desaparece(cliente):
    propuesta = cliente.post(MEDS, json={"nombre": "Metformina", "hora": "14:00"}, headers=LUCIA).json()["id"]
    assert cliente.post(f"{MEDS}/{propuesta}/rechazar", headers=CARMEN).json()["estado"] == "rechazado"
    assert "Metformina" not in [m["nombre"] for m in lista(cliente)["medicamentos"]]


@pytest.mark.parametrize(
    "ruta, quien",
    [
        ("/personas/P-0007/medicamentos", ANA),  # principal de Luis, pero Luis no dio el permiso de recordatorios
        ("/personas/P-0007/medicamentos", MARCO),  # contacto alterno
        (MEDS, JORGE),  # alterno de Carmen
        (MEDS, COORD),
        (MEDS, ANA),  # no es familiar de Carmen
    ],
)
def test_caso_15_solo_el_principal_con_el_permiso_propone(cliente, ruta, quien):
    assert cliente.post(ruta, json={"nombre": "Metformina", "hora": "14:00"}, headers=quien).status_code == 403


def test_solo_ella_cambia_la_hora_o_lo_quita_y_las_tomas_pasadas_se_conservan(cliente, motor):
    calcio = next(m for m in lista(cliente)["medicamentos"] if m["nombre"] == "Calcio")["id"]
    assert cliente.post(f"{MEDS}/{calcio}/tomas", headers=CARMEN).status_code == 201  # la ruta de tomas sigue viva
    assert cliente.put(f"{MEDS}/{calcio}", json={"hora": "20:00"}, headers=LUCIA).status_code == 403
    assert cliente.put(f"{MEDS}/{calcio}", json={"hora": "20:00"}, headers=CARMEN).json()["hora"] == "20:00"
    assert cliente.delete(f"{MEDS}/{calcio}", headers=LUCIA).status_code == 403
    assert cliente.delete(f"{MEDS}/{calcio}", headers=CARMEN).json()["estado"] == "retirado"
    assert "Calcio" not in [m["nombre"] for m in lista(cliente)["medicamentos"]]
    assert cliente.delete(f"{MEDS}/{calcio}", headers=CARMEN).status_code == 404
    with Session(motor) as s:
        assert s.exec(select(TomaMedicamento).where(TomaMedicamento.medicamento_id == calcio)).all()


def test_una_propuesta_no_se_quita_hay_que_decidirla(cliente):
    propuesta = cliente.post(MEDS, json={"nombre": "Metformina", "hora": "14:00"}, headers=LUCIA).json()["id"]
    assert cliente.delete(f"{MEDS}/{propuesta}", headers=CARMEN).status_code == 409


def test_el_proximo_recordatorio_solo_toma_los_activos(cliente):
    cliente.post(MEDS, json={"nombre": "Metformina", "hora": "09:30"}, headers=LUCIA)  # propuesto, a las 9:30
    proximo = cliente.get("/personas/P-0012", headers=CARMEN).json()["proximo_recordatorio"]
    assert proximo["medicamento"] == "Calcio"  # el reloj está a las 9:00: la propuesta no cuenta


# --- Migración al arrancar -----------------------------------------------------------------------------------------


def test_la_migracion_agrega_las_columnas_sin_borrar_datos():
    motor = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    with motor.begin() as c:
        c.execute(text("CREATE TABLE medicamento (id INTEGER PRIMARY KEY, persona_id VARCHAR, nombre VARCHAR, hora TIME, activo BOOLEAN)"))
        c.execute(text("INSERT INTO medicamento VALUES (1, 'P-0012', 'Calcio', '19:30:00', 1)"))
    assert migrar(motor) == ["medicamento.estado", "medicamento.propuesto_por", "medicamento.fecha_estado"]
    assert migrar(motor) == []  # la segunda vez no hace nada
    assert {c["name"] for c in inspect(motor).get_columns("medicamento")} >= {"estado", "propuesto_por", "fecha_estado"}
    with motor.connect() as c:
        assert c.execute(text("SELECT nombre, estado FROM medicamento")).one() == ("Calcio", "activo")


# --- Panel: series ------------------------------------------------------------------------------------------------


def test_senales_de_2_o_4_semanas_sin_confianza(cliente):
    for dias in (14, 28):
        datos = cliente.get(f"/mis/senales/P-0012?dias={dias}", headers=LUCIA).json()["dias"]
        assert len(datos) == dias and all(set(d) == {"fecha", "senal", "mostrar_como"} for d in datos)
        assert datos[-1]["fecha"] == "2026-11-23"
    assert cliente.get("/mis/senales/P-0012?dias=7", headers=LUCIA).status_code == 422


def test_continuidad_por_semana(cliente):
    semanas = cliente.get("/mis/continuidad-semanal/P-0012?semanas=4", headers=LUCIA).json()["semanas"]
    assert len(semanas) == 4 and all(s["de"] == 7 and 0 <= s["dias_con_platica"] <= 7 for s in semanas)
    assert semanas[-1]["hasta"] == "2026-11-23" and semanas[0]["desde"] == "2026-10-27"


def test_coordinacion_no_ve_las_series(cliente):
    assert cliente.get("/mis/senales/P-0012", headers=COORD).status_code == 403
    assert cliente.get("/mis/continuidad-semanal/P-0012", headers=COORD).status_code == 403


# --- Eventos ------------------------------------------------------------------------------------------------------


def test_eventos_del_principal_sin_texto_de_platicas(cliente):
    secreto = "Mi comadre Eulalia me trajo pozole verde"
    platicar(cliente, CARMEN, secreto)
    r = cliente.get("/mis/eventos/P-0012?dias=14", headers=LUCIA)
    assert r.status_code == 200
    eventos = r.json()["eventos"]
    assert {e["tipo"] for e in eventos} <= set(TIPOS)
    assert eventos == sorted(eventos, key=lambda e: e["fecha"], reverse=True)
    assert any(e["tipo"] == "platica" for e in eventos)
    for palabra in ("eulalia", "pozole", "comadre"):
        assert palabra not in r.text.lower()
    assert all("nota" not in e and "motivo" not in e for e in eventos)
    # La señal va con su confianza (docs/04 §1); la inconclusa y la corregida no la llevan.
    con_senal = [e for e in eventos if e["tipo"] == "platica" and e["mostrar_como"] == "senal"]
    assert con_senal and all(e["confianza"] in ("media", "alta") for e in con_senal)
    assert all("confianza" not in e for e in eventos if e["tipo"] == "platica" and e["mostrar_como"] != "senal")


def test_eventos_de_una_alerta_con_quien_la_atendio(cliente):
    platicar(cliente, LUIS, "Me siento solo, nadie me visita.")
    adelantar(cliente, 11)  # Ana → Marco → Coordinación
    alerta = cliente.get("/alertas", headers=COORD).json()["alertas"][0]["id"]
    cliente.post(f"/alertas/{alerta}/accion", json={"tipo": "llame", "nota": "Platicamos de su nieta Rocío"}, headers=COORD)
    r = cliente.get("/mis/eventos/P-0007", headers=ANA)
    eventos = r.json()["eventos"]
    estados = [e["a_estado"] for e in eventos if e["tipo"] == "alerta"]
    assert {"Notificada", "Sin respuesta", "Pendiente de seguimiento humano", "Atendida"} <= set(estados)
    accion = next(e for e in eventos if e["tipo"] == "accion")
    assert accion["accion"] == "llame" and accion["quien"] == {"tipo": "coordinacion", "nombre": None}
    assert "Rocío" not in r.text  # la nota no sale


def test_las_tomas_salen_solo_con_el_permiso_de_recordatorios(cliente):
    calcio = next(m for m in lista(cliente)["medicamentos"] if m["nombre"] == "Calcio")["id"]
    cliente.post(f"{MEDS}/{calcio}/tomas", headers=CARMEN)
    carmen = cliente.get("/mis/eventos/P-0012", headers=LUCIA).json()
    assert carmen["con_medicamentos"] is True
    assert any(e["tipo"] == "medicamento" and e["medicamento"] == "Calcio" for e in carmen["eventos"])
    luis = cliente.get("/mis/eventos/P-0007", headers=ANA).json()
    assert luis["con_medicamentos"] is False and all(e["tipo"] != "medicamento" for e in luis["eventos"])


@pytest.fixture
def admin(monkeypatch):
    monkeypatch.setattr(get_settings(), "admin_clave_hash", generar_hash("x"))
    administracion.reiniciar()
    yield
    administracion.reiniciar()


def test_caso_16_solo_el_principal_ve_los_eventos(cliente, admin):
    for quien in (MARCO, COORD, DEMO, LUIS):
        assert cliente.get("/mis/eventos/P-0007", headers=quien).status_code == 403
    sesion = cliente.post("/admin/entrar", json={"clave": "x"}).json()["sesion"]
    assert cliente.get("/mis/eventos/P-0007", headers={"X-Admin-Token": sesion}).status_code == 403
    assert cliente.get("/mis/eventos/P-0007", headers=ANA).status_code == 200


def test_tras_dejar_de_compartir_el_principal_ya_no_ve_eventos(cliente):
    cliente.put("/personas/P-0012/consentimientos/compartir_familiar", json={"vigente": False}, headers=CARMEN)
    assert cliente.get("/mis/eventos/P-0012", headers=LUCIA).status_code == 403

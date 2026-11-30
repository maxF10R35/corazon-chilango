"""P21 · Cuentas y modo real (docs/01 §9, docs/03 casos 19 a 24): un usuario por persona, registro por la persona
mayor o por un cuidador, PIN de 8 dígitos, sesión guardada, aviso de privacidad, códigos de invitación, cambio de PIN
por el principal, hora real con revisión de plazos y respaldos. Solo datos ficticios."""

import sqlite3
from collections.abc import Iterator
from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.config import get_settings
from app.db import get_session
from app.domain import clock
from app.domain import cuentas as dc
from app.models import Alerta, Cuenta, SesionApp, TokenActivacion
from app.models.enums import EstadoAlerta
from app.servicios import cuentas as servicio
from app.servicios.respaldos import respaldar

AVISO = dc.AVISO_VERSION
PIN_CARMEN = "27053194"
CLAVE_LUCIA = "lucia-clave-ficticia"
CLAVE_COORD = "coordinacion-ficticia"
CARMEN = {"nombre": "Carmen", "telefono": "5500000012", "pin": PIN_CARMEN}
LUCIA = {"nombre": "Lucía", "telefono": "5500000101", "correo": "lucia@ejemplo.com", "contrasena": CLAVE_LUCIA, "parentesco": "hija"}


@pytest.fixture
def real(motor, monkeypatch) -> Iterator[TestClient]:
    """La API con MODO=real, base vacía (sin semilla) y solo la cuenta de Coordinación."""
    from app.conversation.sesiones import ServicioConversacion
    from app.main import create_app
    from app.routers import sesiones as router_sesiones

    monkeypatch.setattr(get_settings(), "modo", "real")
    monkeypatch.setattr(router_sesiones, "servicio", ServicioConversacion())
    servicio.reiniciar()
    with Session(motor) as db:
        servicio.crear_coordinacion(
            db, coordinador_id="C-COY01", nombre="Coordinación Coyoacán", horario="lun-dom 00:00-23:59",
            correo="coordinacion@ejemplo.com", contrasena=CLAVE_COORD, ahora=clock.ahora_real(),
        )
    app = create_app()

    def sesion_de_prueba() -> Iterator[Session]:
        with Session(motor) as db:
            yield db

    app.dependency_overrides[get_session] = sesion_de_prueba
    yield TestClient(app)
    clock.usar_hora_simulada()
    servicio.reiniciar()


def con(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def registrar_persona(cliente, **cambios):
    return cliente.post("/cuentas/registro/persona", json={**CARMEN, "aviso_version": AVISO, **cambios})


def registrar_cuidador(cliente, **cambios):
    cuerpo = {**LUCIA, "persona": CARMEN, "aviso_version": AVISO, **cambios}
    return cliente.post("/cuentas/registro/cuidador", json=cuerpo)


def entrar(cliente, identificador, credencial):
    return cliente.post("/cuentas/entrar", json={"identificador": identificador, "credencial": credencial})


def configurar(cliente, token, persona_id):
    """La persona acepta los permisos de la configuración inicial (docs/04 §3 punto 3)."""
    for tipo in ("compartir_familiar", "escalamiento_coordinacion", "aviso_en_crisis"):
        r = cliente.put(f"/personas/{persona_id}/consentimientos/{tipo}", json={"vigente": True}, headers=con(token))
        assert r.status_code == 200, r.text


def platica(cliente, token, *frases):
    inicio = cliente.post("/sesiones/iniciar", headers=con(token)).json()
    respuestas = [cliente.post(f"/sesiones/{inicio['sesion_id']}/turno", json={"texto": f}, headers=con(token)).json() for f in frases]
    cliente.post(f"/sesiones/{inicio['sesion_id']}/terminar", headers=con(token))
    return inicio, respuestas


@pytest.fixture
def cuidador_y_carmen(real):
    """Lucía registra a Carmen; Carmen entra, acepta el aviso, da sus permisos y autoriza a Lucía con Cochi."""
    r = registrar_cuidador(real)
    assert r.status_code == 201, r.text
    lucia, persona_id = r.json()["token"], r.json()["persona_id"]
    carmen = entrar(real, "5500000012", PIN_CARMEN).json()["token"]
    real.post("/cuentas/aviso", json={"version": AVISO}, headers=con(carmen))
    configurar(real, carmen, persona_id)
    inicio, _ = platica(real, carmen, "Sí")
    assert "Lucía le ayudó a registrarse en la app" in inicio["saludo"]
    return real, lucia, carmen, persona_id


# --- Caso 19: sin demo y sin sesión --------------------------------------------------------------------------------


def test_en_modo_real_no_hay_demo_ni_usuarios_de_prueba(real):
    assert real.get("/health").json()["modo"] == "real"
    assert real.get("/demo/usuarios").status_code == 404
    assert real.get("/auth/demo").status_code == 404
    assert real.get("/alertas", headers={"X-Demo-User": "F-LUCIA"}).status_code == 401
    assert real.get("/alertas").status_code == 401
    assert real.get("/alertas", headers=con("token-inventado")).status_code == 401
    assert real.get("/cuentas/aviso").json() == {"version": AVISO}


def test_la_hora_es_la_real_y_no_se_adelanta(real):
    assert abs((clock.ahora() - clock.ahora_real()).total_seconds()) < 5
    with pytest.raises(ValueError):
        clock.adelantar(1)


# --- Registro de la persona mayor --------------------------------------------------------------------------------


def test_la_persona_se_registra_con_su_telefono_y_su_pin_y_ya_acepto_el_aviso(real, motor):
    r = registrar_persona(real)
    assert r.status_code == 201, r.text
    datos = r.json()
    assert datos["usuario"]["rol"] == "persona_mayor" and datos["usuario"]["etiqueta"] == "Carmen"
    yo = real.get("/cuentas/yo", headers=con(datos["token"])).json()
    assert yo["aviso_aceptado"] is True
    resumen = real.get(f"/personas/{datos['usuario']['id']}", headers=con(datos["token"]))
    assert resumen.status_code == 200 and resumen.json()["configuracion_pendiente"] is True
    with Session(motor) as db:
        cuenta = db.exec(select(Cuenta).where(Cuenta.tipo == "persona_mayor")).one()
        assert cuenta.identificador == "5500000012" and cuenta.creada_por == cuenta.usuario_id
        assert cuenta.hash_credencial.startswith("scrypt:") and PIN_CARMEN not in cuenta.hash_credencial


@pytest.mark.parametrize(
    ("cambios", "estado", "motivo"),
    [
        ({"pin": "2705319"}, 422, "pin_formato"),
        ({"pin": "2705319a"}, 422, "pin_formato"),
        ({"pin": "11111111"}, 422, "pin_facil"),
        ({"pin": "12345678"}, 422, "pin_facil"),
        ({"pin": "87654321"}, 422, "pin_facil"),
        ({"telefono": "551234567"}, 422, "telefono"),  # 10 dígitos (P22: cualquier celular)
        ({"nombre": "Carmen 123"}, 422, "nombre"),
        ({"aviso_version": "otra"}, 422, "aviso_version"),
    ],
)
def test_el_registro_dice_que_corregir_sin_regresar_el_pin(real, cambios, estado, motivo):
    r = registrar_persona(real, **cambios)
    assert r.status_code == estado and r.json()["detail"]["motivo"] == motivo
    assert "2705319" not in r.text


def test_un_telefono_con_cuenta_no_se_registra_dos_veces(real):
    registrar_persona(real)
    assert registrar_persona(real, nombre="Otra").json()["detail"]["motivo"] == "telefono_en_uso"


# --- Entrar, sesión guardada y cerrar sesión (casos 23 y 24) ----------------------------------------------------------


def test_entra_con_su_telefono_y_su_pin_y_la_sesion_sigue_hasta_cerrarla(real):
    registrar_persona(real)
    r = entrar(real, "55 0000 0012", PIN_CARMEN)
    assert r.status_code == 200 and r.json()["aviso_aceptado"] is True
    token = r.json()["token"]
    for _ in range(3):
        assert real.get("/cuentas/yo", headers=con(token)).status_code == 200
    assert real.post("/cuentas/salir", headers=con(token)).status_code == 204
    assert real.get("/cuentas/yo", headers=con(token)).status_code == 401  # caso 24


def test_tres_fallos_obligan_a_esperar_y_no_revelan_si_la_cuenta_existe(real):
    registrar_persona(real)
    for telefono in ("5500000012", "5500000099"):  # con cuenta y sin cuenta: lo mismo
        respuestas = [entrar(real, telefono, "40718263") for _ in range(4)]
        assert [r.status_code for r in respuestas] == [401, 401, 401, 429]
        assert {r.json()["detail"]["motivo"] for r in respuestas[:3]} == {"credencial"}
        assert respuestas[2].json()["detail"]["espera_s"] == 300  # el tercero empieza 5 min
        assert 0 < respuestas[3].json()["detail"]["espera_s"] <= 300
    assert entrar(real, "5500000012", PIN_CARMEN).status_code == 429  # ni con el PIN correcto mientras espera


def test_un_acierto_reinicia_los_intentos(real):
    registrar_persona(real)
    entrar(real, "5500000012", "40718263")
    entrar(real, "5500000012", "40718263")
    assert entrar(real, "5500000012", PIN_CARMEN).status_code == 200
    assert entrar(real, "5500000012", "40718263").status_code == 401  # vuelve a tener 3


def test_coordinacion_entra_con_correo_y_contrasena(real):
    r = entrar(real, "Coordinacion@ejemplo.com", CLAVE_COORD)
    assert r.status_code == 200 and r.json()["usuario"]["rol"] == "coordinacion"
    assert real.get("/coordinacion", headers=con(r.json()["token"])).status_code == 200


# --- Registro por un cuidador y aviso pendiente (casos 20 y 21) -----------------------------------------------------


def test_el_cuidador_no_ve_nada_de_la_persona_hasta_que_ella_lo_autoriza(real):
    r = registrar_cuidador(real)
    assert r.status_code == 201, r.text
    lucia, persona_id = r.json()["token"], r.json()["persona_id"]
    usuario = r.json()["usuario"]
    assert (usuario["rol"], usuario["etiqueta"]) == ("familiar", "Lucía")
    assert usuario["id"].startswith("F-") and "LUC" not in usuario["id"]  # P24: el id ya no lleva el nombre
    (vista,) = real.get("/familiar/personas", headers=con(lucia)).json()
    assert vista["esperando"] is True and vista["estado_vinculo"] == "aceptado" and not vista["principal"]
    for ruta in (f"/mis/tendencia/{persona_id}", f"/personas/{persona_id}/ficha", f"/personas/{persona_id}/medicamentos"):
        assert real.get(ruta, headers=con(lucia)).status_code == 403, ruta
    assert real.get("/alertas", headers=con(lucia)).json()["alertas"] == []
    # Sí puede ver la lista de contactos y agregar a los demás familiares.
    assert real.get(f"/personas/{persona_id}/vinculos", headers=con(lucia)).status_code == 200


def test_la_persona_registrada_por_un_cuidador_acepta_el_aviso_al_entrar(real):
    persona_id = registrar_cuidador(real).json()["persona_id"]
    r = entrar(real, "5500000012", PIN_CARMEN)
    assert r.status_code == 200 and r.json()["aviso_aceptado"] is False
    carmen = r.json()["token"]
    bloqueado = real.get(f"/personas/{persona_id}", headers=con(carmen))
    assert bloqueado.status_code == 403 and bloqueado.json()["detail"]["motivo"] == "aviso_pendiente"
    assert real.get("/cuentas/yo", headers=con(carmen)).json()["aviso_aceptado"] is False
    assert real.post("/cuentas/aviso", json={"version": "otra"}, headers=con(carmen)).status_code == 422
    assert real.post("/cuentas/aviso", json={"version": AVISO}, headers=con(carmen)).status_code == 200
    assert real.get(f"/personas/{persona_id}", headers=con(carmen)).status_code == 200


def test_cuando_ella_lo_autoriza_el_cuidador_queda_como_principal(cuidador_y_carmen):
    cliente, lucia, _, persona_id = cuidador_y_carmen
    (vista,) = cliente.get("/familiar/personas", headers=con(lucia)).json()
    assert (vista["esperando"], vista["principal"], vista["orden"]) == (False, True, 1)
    assert cliente.get(f"/mis/tendencia/{persona_id}", headers=con(lucia)).status_code == 200


# --- Código de invitación ----------------------------------------------------------------------------------------


def test_el_cuidador_agrega_a_un_familiar_y_este_entra_con_su_codigo(real, motor):
    r = registrar_cuidador(real)
    lucia, persona_id = r.json()["token"], r.json()["persona_id"]
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    alta = real.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(lucia))
    assert alta.status_code == 201, alta.text
    codigo = alta.json()["codigo"]
    assert alta.json()["vence_en_horas"] == 72 and len(codigo) == 9 and codigo[4] == "-"
    with Session(motor) as db:
        assert db.exec(select(TokenActivacion)).one().hash_token == dc.hash_token(codigo)  # nunca en claro

    escrito = codigo.lower().replace("-", " ")  # como lo dicte o lo copie
    entra = real.post("/cuentas/invitacion", json={"codigo": escrito, "contrasena": "fer-clave-ficticia", "aviso_version": AVISO})
    assert entra.status_code == 200, entra.text
    assert entra.json()["usuario"]["etiqueta"] == "Fer"
    otra_vez = real.post("/cuentas/invitacion", json={"codigo": codigo, "contrasena": "fer-clave-ficticia", "aviso_version": AVISO})
    assert otra_vez.status_code == 410  # un solo uso
    assert entrar(real, "fer@ejemplo.com", "fer-clave-ficticia").status_code == 200


def test_cochi_pregunta_primero_por_el_cuidador_y_despues_por_los_demas(real):
    r = registrar_cuidador(real)
    lucia, persona_id = r.json()["token"], r.json()["persona_id"]
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    codigo = real.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(lucia)).json()["codigo"]
    real.post("/cuentas/invitacion", json={"codigo": codigo, "contrasena": "fer-clave-ficticia", "aviso_version": AVISO})
    carmen = entrar(real, "5500000012", PIN_CARMEN).json()["token"]
    real.post("/cuentas/aviso", json={"version": AVISO}, headers=con(carmen))
    configurar(real, carmen, persona_id)
    primera, _ = platica(real, carmen, "Sí")
    assert "Lucía le ayudó a registrarse" in primera["saludo"]
    segunda, _ = platica(real, carmen, "Sí")
    assert "Ya quedó Fer en su lista" in segunda["saludo"]


def test_un_codigo_equivocado_no_entra_y_muchos_obligan_a_esperar(real):
    cuerpo = {"codigo": "AAAA-AAAA", "contrasena": "una-clave-ficticia", "aviso_version": AVISO}
    estados = [real.post("/cuentas/invitacion", json=cuerpo).status_code for _ in range(11)]
    assert estados[:10] == [410] * 10 and estados[10] == 429


# --- Cambiar el PIN (caso 22) -------------------------------------------------------------------------------------


def test_solo_el_principal_cambia_el_pin_y_cochi_se_lo_dice_una_vez(cuidador_y_carmen, motor):
    cliente, lucia, carmen, persona_id = cuidador_y_carmen
    assert cliente.put(f"/personas/{persona_id}/pin", json={"pin": "58203716"}, headers=con(carmen)).status_code == 403
    coord = entrar(cliente, "coordinacion@ejemplo.com", CLAVE_COORD).json()["token"]
    assert cliente.put(f"/personas/{persona_id}/pin", json={"pin": "58203716"}, headers=con(coord)).status_code == 403
    r = cliente.put(f"/personas/{persona_id}/pin", json={"pin": "58203716"}, headers=con(lucia))
    assert r.status_code == 200, r.text
    assert entrar(cliente, "5500000012", PIN_CARMEN).status_code == 401
    assert cliente.get("/cuentas/yo", headers=con(carmen)).status_code == 401  # S1 (cierre de P23): se cierra
    carmen = entrar(cliente, "5500000012", "58203716").json()["token"]
    with Session(motor) as db:
        cuenta = db.exec(select(Cuenta).where(Cuenta.usuario_id == persona_id)).one()
        lucia_id = cliente.get("/cuentas/yo", headers=con(lucia)).json()["usuario"]["id"]
        assert cuenta.pin_cambiado_por == lucia_id and cuenta.pin_cambiado_en is not None
    primera, _ = platica(cliente, carmen)
    assert "Lucía cambió su PIN el" in primera["saludo"]
    segunda, _ = platica(cliente, carmen)
    assert "cambió su PIN" not in segunda["saludo"]


def test_el_cuidador_que_todavia_no_es_principal_no_cambia_el_pin(real):
    r = registrar_cuidador(real)
    respuesta = real.put(f"/personas/{r.json()['persona_id']}/pin", json={"pin": "58203716"}, headers=con(r.json()["token"]))
    assert respuesta.status_code == 403


# --- Hora real: un plazo vence solo --------------------------------------------------------------------------------


def test_con_la_hora_real_un_plazo_vencido_escala_solo(cuidador_y_carmen, motor, monkeypatch):
    from app import main

    cliente, lucia, carmen, persona_id = cuidador_y_carmen
    platica(cliente, carmen, "Avísale a mi hija que me llame, por favor.", "Sí")
    (alerta,) = cliente.get("/alertas", headers=con(lucia)).json()["alertas"]
    assert alerta["estado"] == "Notificada"
    with Session(motor) as db:  # como si hubieran pasado 2 días sin respuesta
        fila = db.get(Alerta, alerta["id"])
        fila.inicio_responsable = clock.ahora_real() - timedelta(days=2)
        fila.creada_en = fila.inicio_responsable
        db.add(fila)
        db.commit()
    monkeypatch.setattr(main, "engine", motor)
    monkeypatch.setattr(get_settings(), "database_url", "sqlite://")  # sin respaldo en esta prueba
    main.tarea_del_modo_real()
    with Session(motor) as db:
        assert db.get(Alerta, alerta["id"]).estado != EstadoAlerta.NOTIFICADA


# --- Respaldos -----------------------------------------------------------------------------------------------------


def test_respaldo_diario_conserva_las_ultimas_7(tmp_path):
    base = tmp_path / "real.db"
    with sqlite3.connect(base) as conexion:
        conexion.execute("create table t (x)")
    url, carpeta = f"sqlite:///{base}", tmp_path / "respaldos"
    dia = datetime(2026, 11, 1, 3, 0, tzinfo=clock.ZONA_CDMX)
    for n in range(10):
        assert respaldar(url, carpeta, dia + timedelta(days=n)) is not None
    assert respaldar(url, carpeta, dia + timedelta(days=9, hours=5)) is None  # uno por día
    copias = sorted(p.name for p in carpeta.iterdir())
    assert copias == [f"respaldo-2026-11-{d:02d}.db" for d in range(4, 11)]
    assert respaldar("sqlite://", carpeta, dia) is None  # base en memoria: nada


# --- Privacidad: nada en claro -------------------------------------------------------------------------------------


def test_en_la_base_no_queda_ningun_pin_contrasena_token_ni_codigo_en_claro(real, motor):
    r = registrar_cuidador(real)
    lucia, persona_id = r.json()["token"], r.json()["persona_id"]
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    codigo = real.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(lucia)).json()["codigo"]
    with Session(motor) as db:
        volcado = " ".join(
            str(fila) for modelo in (Cuenta, SesionApp, TokenActivacion) for fila in db.exec(select(modelo)).all()
        )
    for secreto in (PIN_CARMEN, CLAVE_LUCIA, CLAVE_COORD, lucia, codigo):
        assert secreto not in volcado


# --- Revisión de seguridad de P21 ----------------------------------------------------------------------------------


def test_en_modo_real_no_existe_el_enlace_de_la_demo(real):
    """Sin límite de intentos y con respuestas distintas para un código usado o inexistente, permitiría adivinar
    códigos de invitación. En modo real solo existe /cuentas/invitacion."""
    assert real.post("/contactos/activar", json={"token": "AAAA-AAAA"}).status_code == 404


def test_el_cuidador_deja_de_agregar_contactos_cuando_ella_entra_y_le_dice_que_no(real):
    r = registrar_cuidador(real)
    lucia, persona_id = r.json()["token"], r.json()["persona_id"]
    carmen = entrar(real, "5500000012", PIN_CARMEN).json()["token"]
    real.post("/cuentas/aviso", json={"version": AVISO}, headers=con(carmen))
    configurar(real, carmen, persona_id)
    inicio, (respuesta,) = platica(real, carmen, "No")
    assert "Lucía le ayudó a registrarse" in inicio["saludo"]
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    assert real.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(lucia)).status_code == 403
    assert real.get(f"/personas/{persona_id}/vinculos", headers=con(lucia)).status_code == 403


def test_los_intentos_sin_cuenta_no_crecen_sin_limite(real, monkeypatch):
    monkeypatch.setattr(servicio, "_MAX_SIN_CUENTA", 5)
    for n in range(12):
        entrar(real, f"55000001{n:02d}", "40718263")
    assert len(servicio._fallos_sin_cuenta) <= 5

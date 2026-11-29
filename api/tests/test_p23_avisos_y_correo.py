"""P23 · Avisos push y correo real (docs/01 §9, docs/03 casos 26 a 28, docs/02 AparatoAviso y CodigoRecuperacion).

Nada sale de verdad: Firebase y el correo se cambian por falsos que solo anotan lo que se habría mandado. Sin
configuración, todo funciona como en P22."""

import base64
import io
import json
import urllib.error
from datetime import timedelta

import pytest
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from sqlmodel import Session, select

from app.archivos_semilla import leer_json_semilla
from app.config import APP_NAME, get_settings
from app.domain import clock
from app.domain import cuentas as dc
from app.domain.avisos import destinatarios
from app.domain.config_reglas import cargar_config
from app.domain.correo import es_ficticio, normalizar_correo
from app.domain.reglas import Disparo, aplicar_disparo, nivel_de
from app.models import Alerta, AparatoAviso, CodigoRecuperacion, Cuenta
from app.models.enums import NivelAlerta, Regla
from app import repositorio as repo
from app.seed import cargar_semilla
from app.servicios import correo, push

from .test_p21_cuentas import (  # noqa: F401  (fixtures `real` y `cuidador_y_carmen`)
    AVISO,
    CLAVE_COORD,
    PIN_CARMEN,
    con,
    configurar,
    cuidador_y_carmen,
    entrar,
    platica,
    real,
    registrar_persona,
)

TEXTOS = leer_json_semilla("textos_avisos.json")
TOKEN_LUCIA = "token-fcm-de-lucia:APA91b" + "x" * 40
TOKEN_COORD = "token-fcm-de-coordinacion:APA91b" + "y" * 40
TOKEN_CARMEN = "token-fcm-de-carmen:APA91b" + "z" * 40
PIN_NUEVO = "61839027"


class FCMFalso:
    def __init__(self, invalidos=()):
        self.enviados: list[str] = []
        self.invalidos = set(invalidos)

    def enviar(self, token: str) -> push.Resultado:
        self.enviados.append(token)
        return push.Resultado.INVALIDO if token in self.invalidos else push.Resultado.OK


class CorreoFalso:
    acepta_ficticios = True

    def __init__(self):
        self.enviados: list[tuple[str, str, str]] = []

    def enviar(self, para: str, asunto: str, cuerpo: str) -> None:
        self.enviados.append((para, asunto, cuerpo))


@pytest.fixture
def fcm():
    falso = FCMFalso()
    push.usar(falso)
    return falso


@pytest.fixture
def buzon():
    falso = CorreoFalso()
    correo.usar(falso)
    return falso


def registrar_aparato(cliente, token_sesion, token_fcm):
    return cliente.put("/cuentas/aparato", json={"token": token_fcm}, headers=con(token_sesion))


def coordinacion(cliente):
    return entrar(cliente, "coordinacion@ejemplo.com", CLAVE_COORD).json()["token"]


# --- Quién recibe el aviso push (docs/03 caso 26) -------------------------------------------------------------------


@pytest.fixture
def carmen_demo(session):
    """Carmen de la semilla: Lucía (orden 1), Jorge (orden 2) y Coordinación, con todos sus permisos."""
    cargar_semilla(session)
    return repo.cargar_contexto(session, "P-0012")


def test_una_alerta_normal_solo_avisa_a_quien_quedo_notificada(carmen_demo):
    resultado = aplicar_disparo(carmen_demo, Disparo(Regla.R1, nivel_de(Regla.R1, cargar_config())), clock.ahora(), cargar_config())
    assert destinatarios(carmen_demo, resultado.alerta, clock.ahora()) == {"F-LUCIA"}


def test_una_r4_inminente_avisa_a_toda_la_familia_y_a_coordinacion(carmen_demo):
    resultado = aplicar_disparo(carmen_demo, Disparo(Regla.R4, NivelAlerta.CUATRO), clock.ahora(), cargar_config())
    assert destinatarios(carmen_demo, resultado.alerta, clock.ahora()) == {"F-LUCIA", "F-JORGE", "C-COY01"}


def test_la_persona_mayor_nunca_esta_entre_quienes_reciben_el_aviso(carmen_demo):
    resultado = aplicar_disparo(carmen_demo, Disparo(Regla.R4, NivelAlerta.CUATRO), clock.ahora(), cargar_config())
    assert "P-0012" not in destinatarios(carmen_demo, resultado.alerta, clock.ahora())


def test_una_alerta_cerrada_no_avisa_a_nadie(carmen_demo):
    resultado = aplicar_disparo(carmen_demo, Disparo(Regla.R1, nivel_de(Regla.R1, cargar_config())), clock.ahora(), cargar_config())
    resultado.alerta.estado = "Atendida"
    assert destinatarios(carmen_demo, resultado.alerta, clock.ahora()) == set()


def test_al_escalar_se_anota_a_cada_quien_una_sola_vez(session):
    """En la demo no hay teléfonos registrados, pero quién ya quedó avisado se anota igual (sin repetir)."""
    cargar_semilla(session)
    ctx = repo.cargar_contexto(session, "P-0012")
    resultado = aplicar_disparo(ctx, Disparo(Regla.R1, nivel_de(Regla.R1, cargar_config())), clock.ahora(), cargar_config())
    repo.guardar_disparo(session, resultado)
    session.commit()
    assert resultado.alerta.avisados_push == ["F-LUCIA"]
    ctx = repo.cargar_contexto(session, "P-0012")
    otra = aplicar_disparo(ctx, Disparo(Regla.R4, NivelAlerta.CUATRO), clock.ahora(), cargar_config())
    repo.guardar_disparo(session, otra)
    session.commit()
    assert sorted(otra.alerta.avisados_push) == ["C-COY01", "F-JORGE", "F-LUCIA"]


# --- Registrar el teléfono (docs/03 caso 28) y mandar el aviso ------------------------------------------------------


def test_el_familiar_registra_su_telefono_y_le_llega_el_aviso_de_su_alerta(cuidador_y_carmen, fcm, motor):
    cliente, lucia, carmen, _ = cuidador_y_carmen
    assert registrar_aparato(cliente, lucia, TOKEN_LUCIA).status_code == 204
    platica(cliente, carmen, "Avísale a mi hija que me llame, por favor.", "Sí")
    assert fcm.enviados == [TOKEN_LUCIA]
    platica(cliente, carmen, "Avísale a mi hija que me llame, por favor.", "Sí")  # la misma alerta: no se repite
    assert fcm.enviados == [TOKEN_LUCIA]


def test_el_aviso_dice_solo_el_texto_fijo_sin_nombres(cuidador_y_carmen, fcm):
    mensaje = push.mensaje(TOKEN_LUCIA)
    assert mensaje["message"]["token"] == TOKEN_LUCIA
    assert mensaje["message"]["notification"] == {"title": APP_NAME, "body": TEXTOS["push"]["cuerpo"]}
    assert f"{APP_NAME}: {TEXTOS['push']['cuerpo'][0].lower()}{TEXTOS['push']['cuerpo'][1:]}" == (
        "Corazón Chilango: tiene un aviso nuevo. Ábralo en la app."
    )
    texto = json.dumps(mensaje, ensure_ascii=False)
    for dato in ("Carmen", "Lucía", "P-0", "F-", "R1", "crisis"):
        assert dato not in texto


def test_al_escalar_a_coordinacion_le_llega_el_aviso(cuidador_y_carmen, fcm, motor, monkeypatch):
    from app import main

    cliente, lucia, carmen, _ = cuidador_y_carmen
    registrar_aparato(cliente, lucia, TOKEN_LUCIA)
    assert registrar_aparato(cliente, coordinacion(cliente), TOKEN_COORD).status_code == 204
    platica(cliente, carmen, "Avísale a mi hija que me llame, por favor.", "Sí")
    with Session(motor) as db:  # como si hubieran pasado 2 días sin respuesta
        fila = db.exec(select(Alerta)).one()
        fila.inicio_responsable = fila.creada_en = clock.ahora_real() - timedelta(days=2)
        db.add(fila)
        db.commit()
    monkeypatch.setattr(main, "engine", motor)
    monkeypatch.setattr(get_settings(), "database_url", "sqlite://")
    main.tarea_del_modo_real()
    assert fcm.enviados == [TOKEN_LUCIA, TOKEN_COORD]


def test_la_persona_mayor_no_registra_telefono_para_avisos(cuidador_y_carmen, fcm):
    cliente, _, carmen, _ = cuidador_y_carmen
    r = registrar_aparato(cliente, carmen, TOKEN_CARMEN)
    assert r.status_code == 403 and r.json()["detail"]["motivo"] == "persona_mayor"


def test_un_token_que_no_tiene_forma_se_rechaza(cuidador_y_carmen):
    cliente, lucia, _, _ = cuidador_y_carmen
    assert registrar_aparato(cliente, lucia, "no vale<script>").status_code == 422


def test_al_cerrar_sesion_se_borra_el_telefono_y_ya_no_le_llega(cuidador_y_carmen, fcm, motor):
    cliente, lucia, carmen, _ = cuidador_y_carmen
    registrar_aparato(cliente, lucia, TOKEN_LUCIA)
    assert cliente.post("/cuentas/salir", headers=con(lucia)).status_code == 204
    with Session(motor) as db:
        assert db.exec(select(AparatoAviso)).all() == []
    platica(cliente, carmen, "Avísale a mi hija que me llame, por favor.", "Sí")
    assert fcm.enviados == []


def test_tambien_se_puede_borrar_sin_cerrar_sesion(cuidador_y_carmen, motor):
    cliente, lucia, _, _ = cuidador_y_carmen
    registrar_aparato(cliente, lucia, TOKEN_LUCIA)
    assert cliente.delete("/cuentas/aparato", headers=con(lucia)).status_code == 204
    with Session(motor) as db:
        assert db.exec(select(AparatoAviso)).all() == []


def test_el_mismo_telefono_con_otra_cuenta_cambia_de_dueno(cuidador_y_carmen, motor):
    cliente, lucia, _, _ = cuidador_y_carmen
    registrar_aparato(cliente, lucia, TOKEN_LUCIA)
    registrar_aparato(cliente, coordinacion(cliente), TOKEN_LUCIA)
    with Session(motor) as db:
        (aparato,) = db.exec(select(AparatoAviso)).all()
        assert db.get(Cuenta, aparato.cuenta_id).usuario_id == "C-COY01"


def test_un_token_que_firebase_ya_no_acepta_se_borra(cuidador_y_carmen, motor):
    cliente, lucia, carmen, _ = cuidador_y_carmen
    push.usar(FCMFalso(invalidos={TOKEN_LUCIA}))
    registrar_aparato(cliente, lucia, TOKEN_LUCIA)
    platica(cliente, carmen, "Avísale a mi hija que me llame, por favor.", "Sí")
    with Session(motor) as db:
        assert db.exec(select(AparatoAviso)).all() == []


def test_sin_firebase_configurado_todo_sigue_igual(cuidador_y_carmen):
    cliente, lucia, carmen, _ = cuidador_y_carmen
    assert push.enviador_actual() is None
    assert registrar_aparato(cliente, lucia, TOKEN_LUCIA).status_code == 204
    platica(cliente, carmen, "Avísale a mi hija que me llame, por favor.", "Sí")
    (alerta,) = cliente.get("/alertas", headers=con(lucia)).json()["alertas"]
    assert alerta["estado"] == "Notificada"


# --- Envío por Firebase (HTTP v1), con la red falsa ----------------------------------------------------------------


class RespuestaFalsa(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False


@pytest.fixture
def credenciales():
    clave = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pem = clave.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    datos = {
        "type": "service_account",
        "project_id": "proyecto-ficticio",
        "client_email": "envios@proyecto-ficticio.iam.gserviceaccount.com",
        "private_key": pem.decode(),
        "token_uri": "https://oauth2.googleapis.com/token",
    }
    return datos, clave.public_key()


def _b64(parte: str) -> bytes:
    return base64.urlsafe_b64decode(parte + "=" * (-len(parte) % 4))


def test_fcm_pide_acceso_con_un_jwt_firmado_y_manda_el_mensaje(credenciales):
    datos, publica = credenciales
    pedidos = []

    def abrir(pedido, timeout):
        pedidos.append(pedido)
        if pedido.full_url == datos["token_uri"]:
            return RespuestaFalsa(json.dumps({"access_token": "acceso-ficticio", "expires_in": 3600}).encode())
        return RespuestaFalsa(b'{"name": "projects/proyecto-ficticio/messages/1"}')

    enviador = push.EnviadorFCM(datos, abrir=abrir)
    assert enviador.enviar(TOKEN_LUCIA) == push.Resultado.OK
    assert enviador.enviar(TOKEN_COORD) == push.Resultado.OK
    acceso, envio, segundo = pedidos
    assert sum(p.full_url == datos["token_uri"] for p in pedidos) == 1  # el acceso se reutiliza
    jwt = dict(x.split("=", 1) for x in acceso.data.decode().split("&"))["assertion"]
    cabecera, cuerpo, firma = jwt.split(".")
    publica.verify(_b64(firma), f"{cabecera}.{cuerpo}".encode(), padding.PKCS1v15(), hashes.SHA256())
    reclamos = json.loads(_b64(cuerpo))
    assert reclamos["iss"] == datos["client_email"] and reclamos["aud"] == datos["token_uri"]
    assert reclamos["scope"] == "https://www.googleapis.com/auth/firebase.messaging"
    assert envio.full_url == "https://fcm.googleapis.com/v1/projects/proyecto-ficticio/messages:send"
    assert envio.get_header("Authorization") == "Bearer acceso-ficticio"
    assert json.loads(envio.data) == push.mensaje(TOKEN_LUCIA)


@pytest.mark.parametrize(
    ("codigo", "cuerpo", "esperado"),
    [
        (404, {"error": {"status": "NOT_FOUND", "details": [{"errorCode": "UNREGISTERED"}]}}, push.Resultado.INVALIDO),
        (400, {"error": {"status": "INVALID_ARGUMENT", "message": "The registration token is not a valid FCM registration token"}}, push.Resultado.INVALIDO),
        (403, {"error": {"status": "PERMISSION_DENIED", "details": [{"errorCode": "SENDER_ID_MISMATCH"}]}}, push.Resultado.INVALIDO),
        (400, {"error": {"status": "INVALID_ARGUMENT", "message": "Invalid JSON payload"}}, push.Resultado.ERROR),
        (500, {"error": {"status": "INTERNAL"}}, push.Resultado.ERROR),
        (429, {"error": {"status": "RESOURCE_EXHAUSTED"}}, push.Resultado.ERROR),
    ],
)
def test_fcm_solo_da_por_invalido_un_token_que_firebase_rechaza(credenciales, codigo, cuerpo, esperado):
    datos, _ = credenciales

    def abrir(pedido, timeout):
        if pedido.full_url == datos["token_uri"]:
            return RespuestaFalsa(json.dumps({"access_token": "acceso", "expires_in": 3600}).encode())
        raise urllib.error.HTTPError(pedido.full_url, codigo, "error", {}, io.BytesIO(json.dumps(cuerpo).encode()))

    assert push.EnviadorFCM(datos, abrir=abrir).enviar(TOKEN_LUCIA) == esperado


def test_sin_red_el_envio_falla_sin_romper_nada(credenciales):
    datos, _ = credenciales

    def abrir(pedido, timeout):
        raise urllib.error.URLError("sin red")

    assert push.EnviadorFCM(datos, abrir=abrir).enviar(TOKEN_LUCIA) == push.Resultado.ERROR


def test_una_ruta_de_credenciales_que_no_existe_deja_los_avisos_apagados(monkeypatch, tmp_path):
    monkeypatch.setattr(get_settings(), "firebase_credenciales", str(tmp_path / "no-existe.json"))
    push.usar(push.SIN_CARGAR)
    assert push.enviador_actual() is None


# --- Correos reales aceptados (CLAUDE.md regla 10) ------------------------------------------------------------------


@pytest.mark.parametrize(
    ("escrito", "guardado"),
    [("Ana.Perez@Gmail.com", "ana.perez@gmail.com"), (" lucia@ejemplo.com ", "lucia@ejemplo.com"), ("a+b@empresa.com.mx", "a+b@empresa.com.mx")],
)
def test_se_acepta_cualquier_correo_y_se_guarda_en_minusculas(escrito, guardado):
    assert normalizar_correo(escrito) == guardado


@pytest.mark.parametrize("escrito", ["sin-arroba", "a@b", "a b@ejemplo.com", "@ejemplo.com", "a@@ejemplo.com", "x" * 120 + "@ejemplo.com"])
def test_un_correo_sin_forma_se_rechaza(escrito):
    with pytest.raises(ValueError):
        normalizar_correo(escrito)


def test_los_correos_ficticios_se_reconocen():
    assert es_ficticio("lucia@ejemplo.com") and not es_ficticio("lucia@gmail.com")


def test_un_cuidador_se_registra_con_un_correo_real(real):
    r = real.post("/cuentas/registro/cuidador", json={
        "nombre": "Violeta", "telefono": "5512345678", "correo": "Violeta.Prueba@Gmail.com", "contrasena": "violeta-clave",
        "parentesco": "hija", "persona": {"nombre": "Ramón", "telefono": "5587654321", "pin": PIN_CARMEN}, "aviso_version": AVISO,
    })
    assert r.status_code == 201, r.text
    assert entrar(real, "violeta.prueba@gmail.com", "violeta-clave").status_code == 200


def test_un_contacto_nuevo_con_correo_real_se_acepta_y_uno_sin_forma_no(cuidador_y_carmen):
    cliente, lucia, _, persona_id = cuidador_y_carmen
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "Fer.Prueba@Outlook.com"}
    assert cliente.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(lucia)).status_code == 201
    malo = {**fer, "nombre_pila": "Pau", "correo": "pau-sin-arroba"}
    assert cliente.post(f"/personas/{persona_id}/contactos", json=malo, headers=con(lucia)).status_code == 422


# --- El código de invitación por correo ------------------------------------------------------------------------------


def test_el_codigo_de_invitacion_llega_al_correo_sin_nombres(cuidador_y_carmen, buzon):
    cliente, lucia, _, persona_id = cuidador_y_carmen
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    alta = cliente.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(lucia)).json()
    assert alta["por_correo"] is True and alta["codigo"]  # también se sigue mostrando
    ((para, asunto, cuerpo),) = buzon.enviados
    assert para == "fer@ejemplo.com" and alta["codigo"] in cuerpo and APP_NAME in asunto
    for nombre in ("Carmen", "Lucía", "Fer"):
        assert nombre not in cuerpo and nombre not in asunto


def test_sin_correo_configurado_el_codigo_solo_se_muestra(cuidador_y_carmen):
    cliente, lucia, _, persona_id = cuidador_y_carmen
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    alta = cliente.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(lucia)).json()
    assert alta["por_correo"] is False and alta["codigo"]


def test_en_la_demo_no_se_manda_ningun_correo(cliente, buzon):
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    alta = cliente.post("/personas/P-0012/contactos", json=fer, headers={"X-Demo-User": "F-LUCIA"})
    assert alta.status_code == 201 and buzon.enviados == []


# --- Olvidé mi PIN (docs/03 caso 27) ---------------------------------------------------------------------------------


def pedir_codigo(cliente, telefono="5500000012"):
    return cliente.post("/cuentas/recuperar", json={"telefono": telefono})


def poner_pin(cliente, codigo, pin=PIN_NUEVO, telefono="5500000012"):
    return cliente.post("/cuentas/recuperar/pin", json={"telefono": telefono, "codigo": codigo, "pin": pin})


def codigo_del_correo(buzon) -> str:
    cuerpo = buzon.enviados[-1][2]
    return next(linea.strip() for linea in cuerpo.splitlines() if linea.strip().replace(" ", "").isdigit())


def test_pedir_el_codigo_responde_igual_exista_o_no_la_cuenta(cuidador_y_carmen, buzon):
    cliente, *_ = cuidador_y_carmen
    con_cuenta, sin_cuenta = pedir_codigo(cliente), pedir_codigo(cliente, "5599999999")
    assert con_cuenta.status_code == sin_cuenta.status_code == 202
    assert con_cuenta.json() == sin_cuenta.json()
    assert len(buzon.enviados) == 1  # solo a la cuenta que existe


def test_el_codigo_llega_al_correo_del_cuidador_que_la_registro(cuidador_y_carmen, buzon):
    cliente, *_ = cuidador_y_carmen
    pedir_codigo(cliente)
    ((para, asunto, cuerpo),) = buzon.enviados
    assert para == "lucia@ejemplo.com" and APP_NAME in asunto
    assert "Carmen" not in cuerpo and "Lucía" not in cuerpo
    assert "lucia@ejemplo.com" not in pedir_codigo(cliente).text  # no se dice a qué correo


def test_si_se_registro_sola_el_codigo_llega_a_su_familiar_principal(real, buzon):
    persona = registrar_persona(real).json()
    persona_id, carmen = persona["usuario"]["id"], persona["token"]
    configurar(real, carmen, persona_id)
    pedir_codigo(real)
    assert buzon.enviados == []  # todavía sin familiares autorizados: a nadie
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    codigo = real.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(carmen)).json()["codigo"]
    real.post("/cuentas/invitacion", json={"codigo": codigo, "contrasena": "fer-clave-ficticia", "aviso_version": AVISO})
    platica(real, carmen, "Sí")  # Cochi le pregunta si autoriza a Fer
    buzon.enviados.clear()
    pedir_codigo(real)
    assert [para for para, *_ in buzon.enviados] == ["fer@ejemplo.com"]


def test_si_ella_no_autorizo_al_cuidador_el_codigo_no_le_llega(real, buzon):
    r = real.post("/cuentas/registro/cuidador", json={
        "nombre": "Lucía", "telefono": "5500000101", "correo": "lucia@ejemplo.com", "contrasena": "lucia-clave-ficticia",
        "parentesco": "hija", "persona": {"nombre": "Carmen", "telefono": "5500000012", "pin": PIN_CARMEN}, "aviso_version": AVISO,
    })
    persona_id = r.json()["persona_id"]
    carmen = entrar(real, "5500000012", PIN_CARMEN).json()["token"]
    real.post("/cuentas/aviso", json={"version": AVISO}, headers=con(carmen))
    configurar(real, carmen, persona_id)
    platica(real, carmen, "No")  # no autoriza a Lucía
    assert pedir_codigo(real).status_code == 202
    assert buzon.enviados == []


def test_con_el_codigo_pone_un_pin_nuevo_y_entra(cuidador_y_carmen, buzon, motor):
    cliente, *_ = cuidador_y_carmen
    pedir_codigo(cliente)
    r = poner_pin(cliente, codigo_del_correo(buzon))
    assert r.status_code == 200, r.text
    assert r.json()["token"] and r.json()["usuario"]["rol"] == "persona_mayor"
    assert entrar(cliente, "5500000012", PIN_NUEVO).status_code == 200
    assert entrar(cliente, "5500000012", PIN_CARMEN).status_code == 401
    with Session(motor) as db:
        cuenta = db.exec(select(Cuenta).where(Cuenta.identificador == "5500000012")).one()
        assert cuenta.pin_cambiado_por == dc.CAMBIO_CON_CODIGO


def test_cochi_le_dice_que_su_pin_se_cambio_con_el_codigo(cuidador_y_carmen, buzon):
    cliente, *_ = cuidador_y_carmen
    pedir_codigo(cliente)
    carmen = poner_pin(cliente, codigo_del_correo(buzon)).json()["token"]
    inicio, _ = platica(cliente, carmen)
    assert "con un código que llegó por correo" in inicio["saludo"]
    otra, _ = platica(cliente, carmen)
    assert "con un código que llegó por correo" not in otra["saludo"]  # una sola vez


def test_el_codigo_sirve_una_sola_vez(cuidador_y_carmen, buzon):
    cliente, *_ = cuidador_y_carmen
    pedir_codigo(cliente)
    codigo = codigo_del_correo(buzon)
    assert poner_pin(cliente, codigo).status_code == 200
    r = poner_pin(cliente, codigo, pin="73920481")
    assert r.status_code == 410 and r.json()["detail"]["motivo"] == "codigo"


def test_tres_intentos_equivocados_inutilizan_el_codigo(cuidador_y_carmen, buzon):
    cliente, *_ = cuidador_y_carmen
    pedir_codigo(cliente)
    codigo = codigo_del_correo(buzon)
    for _ in range(dc.RECUPERACION_INTENTOS):
        assert poner_pin(cliente, "0000 0000").status_code == 410
    assert poner_pin(cliente, codigo).status_code == 410  # ya ni el correcto


def test_un_codigo_vencido_no_sirve(cuidador_y_carmen, buzon, motor):
    cliente, *_ = cuidador_y_carmen
    pedir_codigo(cliente)
    with Session(motor) as db:
        registro = db.exec(select(CodigoRecuperacion)).one()
        assert registro.expira_en - clock.ahora_real() <= timedelta(minutes=dc.RECUPERACION_MINUTOS)
        registro.expira_en = clock.ahora_real() - timedelta(seconds=1)
        db.add(registro)
        db.commit()
    assert poner_pin(cliente, codigo_del_correo(buzon)).status_code == 410


def test_pedir_otro_codigo_anula_el_anterior(cuidador_y_carmen, buzon):
    cliente, *_ = cuidador_y_carmen
    pedir_codigo(cliente)
    primero = codigo_del_correo(buzon)
    pedir_codigo(cliente)
    segundo = codigo_del_correo(buzon)
    assert poner_pin(cliente, primero).status_code == 410 or primero == segundo
    assert poner_pin(cliente, segundo).status_code == 200


def test_a_lo_mas_tres_codigos_por_hora(cuidador_y_carmen, buzon):
    cliente, *_ = cuidador_y_carmen
    respuestas = [pedir_codigo(cliente) for _ in range(dc.RECUPERACION_POR_HORA + 2)]
    assert {r.status_code for r in respuestas} == {202}
    assert len(buzon.enviados) == dc.RECUPERACION_POR_HORA


def test_un_codigo_de_una_persona_no_cambia_el_pin_de_otra(real, buzon):
    for nombre, telefono in (("Carmen", "5500000012"), ("Rosa", "5500000021")):
        persona = registrar_persona(real, nombre=nombre, telefono=telefono).json()
        configurar(real, persona["token"], persona["usuario"]["id"])
    r = poner_pin(real, "1234 5678", telefono="5500000021")
    assert r.status_code == 410


def test_el_pin_nuevo_se_valida_antes_que_el_codigo(cuidador_y_carmen, buzon):
    cliente, *_ = cuidador_y_carmen
    r = poner_pin(cliente, "1234 5678", pin="11111111")
    assert r.status_code == 422 and r.json()["detail"]["motivo"] == "pin_facil"


def test_el_codigo_de_recuperacion_no_se_guarda_en_claro(cuidador_y_carmen, buzon, motor):
    cliente, *_ = cuidador_y_carmen
    pedir_codigo(cliente)
    codigo = codigo_del_correo(buzon)
    with Session(motor) as db:
        volcado = " ".join(str(fila) for fila in db.exec(select(CodigoRecuperacion)).all())
    assert codigo.replace(" ", "") not in volcado and codigo not in volcado


def test_sin_correo_configurado_pedir_el_codigo_responde_igual(cuidador_y_carmen):
    cliente, *_ = cuidador_y_carmen
    assert correo.enviador_actual() is None
    assert pedir_codigo(cliente).status_code == 202


# --- El enviador de correo (SMTP) ------------------------------------------------------------------------------------


class SMTPFalso:
    conexiones: list["SMTPFalso"] = []

    def __init__(self, servidor, puerto, timeout):
        self.servidor, self.puerto, self.pasos, self.mensajes = servidor, puerto, [], []
        SMTPFalso.conexiones.append(self)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        return False

    def starttls(self, context):
        self.pasos.append("starttls")

    def login(self, usuario, clave):
        self.pasos.append(("login", usuario))

    def send_message(self, mensaje):
        self.mensajes.append(mensaje)


@pytest.fixture
def smtp_falso(monkeypatch):
    SMTPFalso.conexiones = []
    monkeypatch.setattr(correo.smtplib, "SMTP", SMTPFalso)
    return SMTPFalso


def test_con_gmail_usa_starttls_e_inicia_sesion(smtp_falso):
    enviador = correo.EnviadorSMTP("smtp.gmail.com", 587, "app@gmail.com", "clave-ficticia", "Corazón Chilango <app@gmail.com>")
    enviador.enviar("persona@gmail.com", "Asunto", "Cuerpo")
    (conexion,) = smtp_falso.conexiones
    assert conexion.pasos == ["starttls", ("login", "app@gmail.com")]
    (mensaje,) = conexion.mensajes
    assert mensaje["To"] == "persona@gmail.com" and "app@gmail.com" in mensaje["From"]


def test_con_el_buzon_de_pruebas_no_hay_cifrado_ni_usuario(smtp_falso):
    enviador = correo.EnviadorSMTP("mailpit", 1025, "", "", "")
    assert enviador.acepta_ficticios
    enviador.enviar("fer@ejemplo.com", "Asunto", "Cuerpo")
    assert smtp_falso.conexiones[0].pasos == []


def test_a_un_correo_ficticio_nunca_se_le_manda_por_un_servidor_real(smtp_falso):
    correo.usar(correo.EnviadorSMTP("smtp.gmail.com", 587, "app@gmail.com", "clave-ficticia", ""))
    assert correo.mandar("fer@ejemplo.com", "correo_prueba") is False
    assert smtp_falso.conexiones == []


def test_el_correo_de_prueba_llega_a_quien_se_escribe(buzon):
    assert correo.mandar("equipo@gmail.com", "correo_prueba") is True
    ((para, asunto, cuerpo),) = buzon.enviados
    assert para == "equipo@gmail.com" and APP_NAME in asunto and "prueba" in cuerpo


def test_sin_configurar_el_correo_queda_apagado(monkeypatch):
    monkeypatch.setattr(get_settings(), "smtp_servidor", "")
    correo.usar(correo.SIN_CARGAR)
    assert correo.enviador_actual() is None


def test_ningun_texto_de_aviso_o_correo_tiene_tuteo_ni_lenguaje_prohibido():
    with open(get_settings().lenguaje_prohibido, encoding="utf-8") as archivo:
        prohibidas = [p["termino"].lower() for p in json.load(archivo)["errores"]]
    texto = json.dumps({k: v for k, v in TEXTOS.items() if not k.startswith("_")}, ensure_ascii=False).lower()
    assert not [p for p in prohibidas if p in texto]
    for tuteo in ("toca ", "escribe ", "abre ", "tu ", "tienes"):
        assert tuteo not in texto


# --- scripts/probar_correo.py ---------------------------------------------------------------------------------------


def test_el_script_de_prueba_manda_al_buzon_de_pruebas(smtp_falso, capsys):
    from scripts.probar_correo import main

    assert main(["--buzon", "fer@ejemplo.com"]) == 0
    (conexion,) = smtp_falso.conexiones
    assert conexion.servidor == "mailpit" and conexion.puerto == 1025 and conexion.mensajes[0]["To"] == "fer@ejemplo.com"
    assert "buzón de pruebas" in capsys.readouterr().out


def test_el_script_sin_correo_configurado_lo_dice_y_no_manda(smtp_falso, capsys):
    from scripts.probar_correo import main

    assert main(["equipo@gmail.com"]) == 1
    assert smtp_falso.conexiones == [] and "no está configurado" in capsys.readouterr().out


def test_el_script_no_manda_a_un_correo_ficticio_por_el_servidor_real(smtp_falso):
    from scripts.probar_correo import main

    correo.usar(correo.EnviadorSMTP("smtp.gmail.com", 587, "app@gmail.com", "clave-ficticia", ""))
    assert main(["fer@ejemplo.com"]) == 2
    assert smtp_falso.conexiones == []


def test_el_script_si_falla_solo_dice_el_tipo_de_error(monkeypatch, capsys):
    from scripts.probar_correo import main

    class SMTPQueFalla(SMTPFalso):
        def send_message(self, mensaje):
            raise OSError("detalle del servidor con datos")

    monkeypatch.setattr(correo.smtplib, "SMTP", SMTPQueFalla)
    correo.usar(correo.EnviadorSMTP("smtp.gmail.com", 587, "app@gmail.com", "clave-ficticia", ""))
    assert main(["equipo@gmail.com"]) == 1
    salida = capsys.readouterr().out
    assert "OSError" in salida and "detalle del servidor" not in salida and "clave-ficticia" not in salida

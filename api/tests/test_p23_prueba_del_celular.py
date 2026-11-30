"""P23 · Notas de la prueba en el celular del 29/11 (docs/DECISIONES_PENDIENTES.md §N, #68–#71)."""

import io
import json
import logging
import threading
import urllib.error

from sqlmodel import Session, SQLModel, create_engine, select

from app.domain import clock
from app.models import AparatoAviso, Cuenta, SesionApp
from app.models.enums import TipoCuenta
from app.servicios import cuentas as servicio
from app.servicios import push

from .test_p21_cuentas import con, cuidador_y_carmen, platica, real  # noqa: F401  (fixtures)
from .test_p23_avisos_y_correo import (  # noqa: F401  (fixtures `fcm` y `credenciales`)
    TOKEN_LUCIA,
    RespuestaFalsa,
    credenciales,
    fcm,
    registrar_aparato,
)

AVISAR_A_LUCIA = "Avísale a mi hija que me llame, por favor."

# --- #68 (b): el mismo teléfono registrado dos veces a la vez -------------------------------------------------------


def test_dos_registros_del_mismo_telefono_a_la_vez_no_fallan(tmp_path):
    """En la prueba del 29/11 la app mandó dos registros a la vez: buscar y luego insertar chocaba con el token único."""
    motor = create_engine(f"sqlite:///{tmp_path / 'base.db'}", connect_args={"check_same_thread": False, "timeout": 30})
    SQLModel.metadata.create_all(motor)
    ahora = clock.ahora_real()
    with Session(motor) as db:
        cuenta = Cuenta(
            usuario_id="F-LUCIA", tipo=TipoCuenta.FAMILIAR, identificador="lucia@ejemplo.com",
            hash_credencial="-", creada_en=ahora, creada_por="F-LUCIA",
        )
        db.add(cuenta)
        db.commit()
        sesion = SesionApp(cuenta_id=cuenta.id, hash_token="h", creada_en=ahora, ultimo_uso=ahora)
        db.add(sesion)
        db.commit()
        ids = (cuenta.id, sesion.id)

    hilos, errores = 6, []
    salida = threading.Barrier(hilos)

    def registrar():
        try:
            with Session(motor) as db:
                cuenta, sesion = db.get(Cuenta, ids[0]), db.get(SesionApp, ids[1])
                salida.wait()
                servicio.registrar_aparato(db, cuenta, sesion, TOKEN_LUCIA, clock.ahora_real())
        except Exception as error:  # noqa: BLE001
            errores.append(type(error).__name__)

    corriendo = [threading.Thread(target=registrar) for _ in range(hilos)]
    for hilo in corriendo:
        hilo.start()
    for hilo in corriendo:
        hilo.join()
    assert errores == []
    with Session(motor) as db:
        assert len(db.exec(select(AparatoAviso)).all()) == 1


def test_registrar_el_mismo_telefono_otra_vez_responde_igual_y_queda_una_vez(cuidador_y_carmen, motor):
    cliente, lucia, _, _ = cuidador_y_carmen
    assert registrar_aparato(cliente, lucia, TOKEN_LUCIA).status_code == 204
    assert registrar_aparato(cliente, lucia, TOKEN_LUCIA).status_code == 204
    with Session(motor) as db:
        assert len(db.exec(select(AparatoAviso)).all()) == 1


# --- #68 (a): el servidor dice qué pasó con cada aviso, sin nombres ni tokens -------------------------------------


def _sin_datos(texto: str) -> None:
    for dato in (TOKEN_LUCIA, "APA91b", "Lucía", "Carmen", "F-", "P-", "@"):
        assert dato not in texto


def test_el_registro_dice_cuantos_avisos_salieron_y_cuanto_tardaron(cuidador_y_carmen, fcm, caplog):
    caplog.set_level(logging.INFO, logger="corazon")
    cliente, lucia, carmen, _ = cuidador_y_carmen
    registrar_aparato(cliente, lucia, TOKEN_LUCIA)
    platica(cliente, carmen, AVISAR_A_LUCIA, "Sí")
    (linea,) = [r.getMessage() for r in caplog.records if r.getMessage().startswith("Avisos push: 1 enviados")]
    assert "0 con error" in linea and " s desde la alerta" in linea
    _sin_datos(caplog.text)


def test_si_quien_recibe_no_tiene_sesion_abierta_en_un_telefono_el_registro_lo_dice(cuidador_y_carmen, fcm, caplog):
    caplog.set_level(logging.INFO, logger="corazon")
    cliente, _, carmen, _ = cuidador_y_carmen
    platica(cliente, carmen, AVISAR_A_LUCIA, "Sí")
    assert fcm.enviados == []
    assert "Avisos push: 1 por avisar sin teléfono registrado" in caplog.text
    _sin_datos(caplog.text)


def test_un_rechazo_de_firebase_queda_con_su_codigo_pero_sin_el_token(credenciales, caplog):
    datos, _ = credenciales
    cuerpo = {"error": {"status": "NOT_FOUND", "message": f"Token {TOKEN_LUCIA}", "details": [{"errorCode": "UNREGISTERED"}]}}

    def abrir(pedido, timeout):
        if pedido.full_url == datos["token_uri"]:
            return RespuestaFalsa(json.dumps({"access_token": "acceso", "expires_in": 3600}).encode())
        raise urllib.error.HTTPError(pedido.full_url, 404, "error", {}, io.BytesIO(json.dumps(cuerpo).encode()))

    caplog.set_level(logging.INFO, logger="corazon")
    assert push.EnviadorFCM(datos, abrir=abrir).enviar(TOKEN_LUCIA) == push.Resultado.INVALIDO
    assert "Firebase no aceptó un aviso: 404 NOT_FOUND UNREGISTERED" in caplog.text
    _sin_datos(caplog.text)


def test_sin_red_el_registro_dice_solo_el_tipo_de_error(credenciales, caplog):
    datos, _ = credenciales

    def abrir(pedido, timeout):
        raise urllib.error.URLError("sin red")

    caplog.set_level(logging.INFO, logger="corazon")
    push.EnviadorFCM(datos, abrir=abrir).enviar(TOKEN_LUCIA)
    assert "No se pudo mandar un aviso push: URLError" in caplog.text


def test_los_registros_de_la_app_se_ven_en_la_consola_desde_info():
    from app import main

    main.registro_visible()
    main.registro_visible()  # al crear la app otra vez no se duplica
    app_registro = logging.getLogger("corazon")
    assert app_registro.level == logging.INFO
    assert sum(getattr(h, "_corazon", False) for h in app_registro.handlers) == 1

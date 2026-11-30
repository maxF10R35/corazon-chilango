"""Avisos push con Firebase Cloud Messaging, HTTP v1 (P23, docs/01 §9, docs/CONFIGURAR_AVISOS_Y_CORREO.md).

A Google solo va el token del teléfono y el texto fijo de `data/seed/textos_avisos.json` («Tiene un aviso nuevo.
Ábralo en la app.»): sin nombres ni nada de la persona mayor. El detalle se ve al abrir la app, con las reglas de
docs/03.

Cómo se dispara: toda transición de una alerta se guarda con `repositorio.guardar_eventos`, que llama a `anotar`. Ahí
se ve quién la recibió y todavía no tiene su aviso (`domain/avisos.py`) y se apuntan sus teléfonos en la sesión de la
base; se mandan solo cuando esa sesión confirma (`after_commit`), en segundo plano. Si se deshace, no sale nada.

Sin `FIREBASE_CREDENCIALES` (o si el archivo no existe) no se manda nada y todo sigue como en P22.
"""

import base64
import json
import logging
import threading
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Iterable
from datetime import datetime
from enum import StrEnum
from pathlib import Path
from typing import Any, Protocol

from sqlalchemy import Engine, event
from sqlmodel import Session, col, select

from ..archivos_semilla import leer_json_semilla
from ..config import APP_NAME, get_settings
from ..domain import avisos, clock
from ..domain.contexto import ContextoPersona
from ..models import Alerta, AparatoAviso, Cuenta
from ..models.enums import TipoCuenta
from . import envios

registro = logging.getLogger("corazon.push")

ALCANCE = "https://www.googleapis.com/auth/firebase.messaging"
URL_ENVIO = "https://fcm.googleapis.com/v1/projects/{proyecto}/messages:send"
CANAL_ANDROID = "avisos"  # el canal que crea la app (P23 paso C); sin él, Android usa uno por omisión
_PENDIENTES = "avisos_push_pendientes"  # llave en `Session.info`
_ANOTADO_EN = "avisos_push_anotado_en"  # hora real del primer aviso apuntado: para medir cuánto tarda en salir


class Resultado(StrEnum):
    OK = "ok"
    INVALIDO = "invalido"  # Firebase dice que ese teléfono ya no recibe: se borra
    ERROR = "error"  # red, cuota o servidor: se intenta con el siguiente aviso


class Enviador(Protocol):
    def enviar(self, token: str) -> Resultado: ...


def mensaje(token: str) -> dict[str, Any]:
    textos = leer_json_semilla("textos_avisos.json")["push"]
    return {
        "message": {
            "token": token,
            "notification": {"title": textos["titulo"].format(app=APP_NAME), "body": textos["cuerpo"]},
            "data": {"abrir": "alertas"},
            "android": {"priority": "HIGH", "notification": {"channel_id": CANAL_ANDROID}},
        }
    }


def _b64(datos: bytes) -> str:
    return base64.urlsafe_b64encode(datos).rstrip(b"=").decode()


def _clasificar(codigo: int, cuerpo: bytes) -> Resultado:
    """Solo se da por inválido un token que Firebase rechaza como tal (docs de FCM HTTP v1, códigos de error)."""
    try:
        error = json.loads(cuerpo or b"{}").get("error", {})
    except ValueError:
        error = {}
    codigos = {d.get("errorCode") for d in error.get("details", []) if isinstance(d, dict)}
    # #68: en el registro, solo los códigos de Firebase (nunca el token ni el mensaje, que puede repetirlo).
    registro.warning(
        "Firebase no aceptó un aviso: %d %s %s", codigo, error.get("status", "-"), ",".join(sorted(c for c in codigos if c)) or "-"
    )
    if codigo == 404 or codigos & {"UNREGISTERED", "SENDER_ID_MISMATCH"}:
        return Resultado.INVALIDO
    if codigo == 400 and "registration token" in str(error.get("message", "")).lower():
        return Resultado.INVALIDO
    return Resultado.ERROR


class EnviadorFCM:
    """Con la clave de servicio: firma un JWT (RS256), lo cambia por un acceso de 1 h y manda cada aviso."""

    def __init__(self, credenciales: dict[str, Any], abrir: Callable[..., Any] = urllib.request.urlopen):
        self._proyecto = credenciales["project_id"]
        self._correo = credenciales["client_email"]
        self._token_uri = credenciales.get("token_uri", "https://oauth2.googleapis.com/token")
        self._clave_pem = credenciales["private_key"].encode()
        self._abrir = abrir
        self._acceso: str | None = None
        self._vence = 0.0
        self._candado = threading.Lock()

    @classmethod
    def desde_archivo(cls, ruta: str) -> "EnviadorFCM":
        return cls(json.loads(Path(ruta).read_text(encoding="utf-8")))

    def _jwt(self, ahora: int) -> str:
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import padding

        cabecera = _b64(json.dumps({"alg": "RS256", "typ": "JWT"}).encode())
        reclamos = {"iss": self._correo, "scope": ALCANCE, "aud": self._token_uri, "iat": ahora, "exp": ahora + 3600}
        cuerpo = _b64(json.dumps(reclamos).encode())
        clave = serialization.load_pem_private_key(self._clave_pem, password=None)
        firma = clave.sign(f"{cabecera}.{cuerpo}".encode(), padding.PKCS1v15(), hashes.SHA256())
        return f"{cabecera}.{cuerpo}.{_b64(firma)}"

    def _acceso_vigente(self) -> str:
        with self._candado:
            ahora = clock.ahora_real().timestamp()  # Google exige la hora real en el JWT
            if self._acceso is None or ahora >= self._vence:
                datos = urllib.parse.urlencode(
                    {"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": self._jwt(int(ahora))}
                ).encode()
                pedido = urllib.request.Request(self._token_uri, data=datos, method="POST")
                pedido.add_header("Content-Type", "application/x-www-form-urlencoded")
                with self._abrir(pedido, timeout=10) as respuesta:
                    cuerpo = json.loads(respuesta.read())
                self._acceso = cuerpo["access_token"]
                self._vence = ahora + int(cuerpo.get("expires_in", 3600)) - 60
            return self._acceso

    def enviar(self, token: str) -> Resultado:
        try:
            acceso = self._acceso_vigente()
            pedido = urllib.request.Request(
                URL_ENVIO.format(proyecto=self._proyecto), data=json.dumps(mensaje(token)).encode(), method="POST"
            )
            pedido.add_header("Authorization", f"Bearer {acceso}")
            pedido.add_header("Content-Type", "application/json; charset=utf-8")
            with self._abrir(pedido, timeout=10):
                return Resultado.OK
        except urllib.error.HTTPError as error:
            if error.code == 401:
                self._acceso = None  # el acceso venció antes de tiempo: se pide otro la siguiente vez
            return _clasificar(error.code, error.read())
        except (urllib.error.URLError, TimeoutError, OSError, ValueError, KeyError) as error:
            registro.warning("No se pudo mandar un aviso push: %s", type(error).__name__)
            return Resultado.ERROR


# --- El enviador vigente --------------------------------------------------------------------------------------------

SIN_CARGAR = object()
_enviador: Any = SIN_CARGAR


def usar(enviador: Any) -> None:
    """Para las pruebas (un falso, o None = apagado) y para volver a leer la configuración (`SIN_CARGAR`)."""
    global _enviador
    _enviador = enviador


def enviador_actual() -> Enviador | None:
    global _enviador
    if _enviador is SIN_CARGAR:
        ruta = get_settings().firebase_credenciales
        _enviador = None
        if ruta:
            try:
                _enviador = EnviadorFCM.desde_archivo(ruta)
                registro.info("Avisos push encendidos (Firebase)")
            except (OSError, ValueError, KeyError) as error:
                registro.warning("Avisos push apagados: no se pudo leer la clave de servicio (%s)", type(error).__name__)
    return _enviador


# --- Apuntar al guardar, mandar al confirmar ------------------------------------------------------------------------


def anotar(db: Session, ctx: ContextoPersona, alerta: Alerta, ahora: datetime) -> None:
    nuevos = avisos.por_avisar(ctx, alerta, ahora)
    if not nuevos:
        return
    alerta.avisados_push = sorted({*alerta.avisados_push, *nuevos})  # lista nueva: así se guarda el JSON
    db.add(alerta)
    filas = db.exec(
        select(Cuenta.usuario_id, AparatoAviso.token)
        .join(Cuenta, col(Cuenta.id) == col(AparatoAviso.cuenta_id))
        .where(col(Cuenta.usuario_id).in_(nuevos), Cuenta.tipo != TipoCuenta.PERSONA_MAYOR)
    ).all()
    sin_telefono = len(set(nuevos) - {usuario for usuario, _ in filas})
    if sin_telefono and enviador_actual() is not None:
        # #68: quien no tiene sesión abierta en ningún teléfono no recibe aviso; verá la alerta al entrar a la app.
        registro.info("Avisos push: %d por avisar sin teléfono registrado (sin sesión abierta en la app)", sin_telefono)
    if filas:
        db.info.setdefault(_PENDIENTES, []).extend(token for _, token in filas)
        db.info.setdefault(_ANOTADO_EN, clock.ahora_real())


def entregar(tokens: Iterable[str], motor: Engine, anotado_en: datetime | None = None) -> None:
    enviador = enviador_actual()
    if enviador is None:
        return
    resultados = {token: enviador.enviar(token) for token in tokens}
    invalidos = [t for t, r in resultados.items() if r == Resultado.INVALIDO]
    if invalidos:
        with Session(motor) as db:
            for aparato in db.exec(select(AparatoAviso).where(col(AparatoAviso.token).in_(invalidos))).all():
                db.delete(aparato)
            db.commit()
    errores = sum(r == Resultado.ERROR for r in resultados.values())
    tardo = f"{(clock.ahora_real() - anotado_en).total_seconds():.1f} s" if anotado_en else "-"
    registro.info(
        "Avisos push: %d enviados, %d teléfonos borrados, %d con error; %s desde la alerta hasta que Firebase los aceptó",
        len(resultados) - len(invalidos) - errores, len(invalidos), errores, tardo,
    )


@event.listens_for(Session, "after_commit")
def _al_confirmar(db: Session) -> None:
    tokens = db.info.pop(_PENDIENTES, None)
    anotado_en = db.info.pop(_ANOTADO_EN, None)
    if tokens and enviador_actual() is not None:
        envios.despachar(entregar, list(dict.fromkeys(tokens)), db.get_bind(), anotado_en)


@event.listens_for(Session, "after_rollback")
def _al_deshacer(db: Session) -> None:
    db.info.pop(_PENDIENTES, None)
    db.info.pop(_ANOTADO_EN, None)

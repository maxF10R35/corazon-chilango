"""Correo por SMTP (P23, docs/01 §9, docs/CONFIGURAR_AVISOS_Y_CORREO.md): el código de invitación y el de «Olvidé
mi PIN». Los textos son fijos (`data/seed/textos_avisos.json`) y no llevan nombres ni nada de las pláticas.

- Gmail (puerto 587): STARTTLS e inicio de sesión con la contraseña de aplicación (api/.env).
- Buzón de pruebas Mailpit (`mailpit`, puerto 1025): sin cifrado ni usuario; muestra los correos en el navegador sin
  mandarlos a nadie.
- A un correo ficticio (`@ejemplo.com`) nunca se le manda por un servidor real: solo al buzón de pruebas.

Sin `SMTP_SERVIDOR` no se manda nada: los códigos se comparten a mano, como en P22.
"""

import logging
import smtplib
import ssl
from email.message import EmailMessage
from typing import Any, Protocol

from ..archivos_semilla import leer_json_semilla
from ..config import APP_NAME, get_settings
from ..domain.correo import es_ficticio
from . import envios

registro = logging.getLogger("corazon.correo")

BUZONES_DE_PRUEBA = ("mailpit", "localhost", "127.0.0.1")


class Enviador(Protocol):
    acepta_ficticios: bool

    def enviar(self, para: str, asunto: str, cuerpo: str) -> None: ...


class EnviadorSMTP:
    def __init__(self, servidor: str, puerto: int, usuario: str, clave: str, remitente: str):
        self.servidor, self.puerto, self.usuario, self._clave = servidor, puerto, usuario, clave
        self.remitente = remitente or usuario or f"{APP_NAME} <sin-respuesta@{servidor}>"
        self.acepta_ficticios = servidor in BUZONES_DE_PRUEBA

    def enviar(self, para: str, asunto: str, cuerpo: str) -> None:
        mensaje = EmailMessage()
        mensaje["From"], mensaje["To"], mensaje["Subject"] = self.remitente, para, asunto
        mensaje.set_content(cuerpo)
        clase = smtplib.SMTP_SSL if self.puerto == 465 else smtplib.SMTP
        with clase(self.servidor, self.puerto, timeout=15) as conexion:
            if self.puerto == 587:
                conexion.starttls(context=ssl.create_default_context())
            if self.usuario:
                conexion.login(self.usuario, self._clave)
            conexion.send_message(mensaje)


SIN_CARGAR = object()
_enviador: Any = SIN_CARGAR


def usar(enviador: Any) -> None:
    """Para las pruebas (un falso, o None = apagado) y para volver a leer la configuración (`SIN_CARGAR`)."""
    global _enviador
    _enviador = enviador


def enviador_actual() -> Enviador | None:
    global _enviador
    if _enviador is SIN_CARGAR:
        s = get_settings()
        _enviador = (
            EnviadorSMTP(s.smtp_servidor, s.smtp_puerto, s.smtp_usuario, s.smtp_clave, s.smtp_remitente)
            if s.smtp_servidor
            else None
        )
    return _enviador


def texto(plantilla: str, **valores: object) -> tuple[str, str]:
    """(asunto, cuerpo) de una plantilla de `textos_avisos.json`."""
    textos = leer_json_semilla("textos_avisos.json")[plantilla]
    return textos["asunto"].format(app=APP_NAME, **valores), textos["cuerpo"].format(app=APP_NAME, **valores)


def _entregar(enviador: Enviador, para: str, asunto: str, cuerpo: str) -> None:
    enviador.enviar(para, asunto, cuerpo)
    registro.info("Se mandó un correo")  # sin a quién ni qué


def mandar(para: str, plantilla: str, **valores: object) -> bool:
    """Lo manda en segundo plano. Devuelve si salió a un servidor (False: correo apagado o ficticio sin buzón de
    pruebas). Si el servidor falla después, solo queda el tipo de error en el registro."""
    enviador = enviador_actual()
    if enviador is None or (es_ficticio(para) and not enviador.acepta_ficticios):
        return False
    asunto, cuerpo = texto(plantilla, **valores)
    envios.despachar(_entregar, enviador, para, asunto, cuerpo)
    return True

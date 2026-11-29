"""Cuentas del modo real (P21, docs/01 §9): reglas puras, sin base ni FastAPI.

- PIN de la persona mayor: 8 dígitos, sin los que se adivinan fácil (todos iguales o seguidos).
- Contraseña de familiares y Coordinación: al menos 8 caracteres.
- Bloqueo escalonado, como Administración (P18): cada 3 fallos seguidos hay que esperar 5 min, luego 10 min y
  después 1 h; un acierto reinicia.
- Tokens de sesión y códigos de invitación: se entregan una vez; en la base solo va su hash.
"""

import hashlib
import re
import secrets
from datetime import datetime, timedelta

from . import correo as correo_dominio
from .clave_admin import generar_hash, verificar

# Versión vigente del aviso de privacidad (docs/aviso_privacidad_borrador.md). Si cambia, todos lo aceptan de nuevo.
AVISO_VERSION = "2026-11-28-borrador"

DIGITOS_PIN = 8
MINIMO_CONTRASENA = 8
POR_BLOQUE = 3
ESPERAS_MIN = (5, 10, 60)
# Sin 0/O ni 1/I/L: el código se dicta o se copia a mano. 8 caracteres de 31 ≈ 40 bits, un solo uso, ⚙ 72 h.
_ALFABETO_CODIGO = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"


class DatoInvalido(ValueError):
    """`str(e)` es el motivo, un valor cerrado que la app traduce («pin_formato», «pin_facil», …)."""


def validar_pin(pin: str) -> str:
    if not re.fullmatch(rf"\d{{{DIGITOS_PIN}}}", pin):
        raise DatoInvalido("pin_formato")
    if len(set(pin)) == 1 or pin in "0123456789012345678" or pin in "9876543210987654321":
        raise DatoInvalido("pin_facil")
    return pin


def validar_contrasena(contrasena: str) -> str:
    if len(contrasena) < MINIMO_CONTRASENA or not contrasena.strip():
        raise DatoInvalido("contrasena_corta")
    return contrasena


def normalizar_correo(correo: str) -> str:
    """P23: cualquier correo con forma de correo (CLAUDE.md regla 10), como en el alta de contactos."""
    try:
        return correo_dominio.normalizar_correo(correo)
    except ValueError:
        raise DatoInvalido("correo") from None


def hash_credencial(credencial: str) -> str:
    return generar_hash(credencial)


def credencial_correcta(credencial: str, guardado: str) -> bool:
    return verificar(credencial, guardado)


# Un hash fijo para comparar cuando el teléfono o el correo no existen: así tarda lo mismo y no revela si la cuenta
# existe (docs/03 caso 23).
HASH_SEÑUELO = generar_hash("señuelo-sin-cuenta")


def espera_tras_fallo(fallos: int) -> timedelta | None:
    """Con `fallos` fallos seguidos (ya contado el último): la espera que empieza, o None si aún quedan intentos."""
    if fallos % POR_BLOQUE:
        return None
    bloque = fallos // POR_BLOQUE
    return timedelta(minutes=ESPERAS_MIN[min(bloque, len(ESPERAS_MIN)) - 1])


def bloqueada(bloqueada_hasta: datetime | None, ahora: datetime) -> timedelta | None:
    """Cuánto falta para poder intentar de nuevo (None si ya se puede)."""
    if bloqueada_hasta is None or bloqueada_hasta <= ahora:
        return None
    return bloqueada_hasta - ahora


def nuevo_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def nuevo_codigo() -> str:
    """Código de invitación legible: «K7M4-Q2XP»."""
    letras = "".join(secrets.choice(_ALFABETO_CODIGO) for _ in range(8))
    return f"{letras[:4]}-{letras[4:]}"


def normalizar_codigo(escrito: str) -> str:
    """Acepta minúsculas, espacios y sin guion: «k7m4 q2xp» → «K7M4-Q2XP»."""
    limpio = re.sub(r"[^0-9A-Za-z]", "", escrito).upper()
    return f"{limpio[:4]}-{limpio[4:]}" if len(limpio) == 8 else limpio


# --- Olvidé mi PIN (P23, docs/03 caso 27) ---------------------------------------------------------------------------
# El código llega al correo ligado: un solo uso, ⚙ 30 min y ⚙ 3 intentos. Son 8 dígitos (se escriben en el teclado de
# números, como el PIN): con 3 intentos por código y ⚙ 3 códigos por hora, adivinarlo es de 9 en 100 millones por hora.

RECUPERACION_MINUTOS = 30
RECUPERACION_INTENTOS = 3
RECUPERACION_POR_HORA = 3
DIGITOS_RECUPERACION = 8
# `Cuenta.pin_cambiado_por` cuando el PIN nuevo se puso con el código del correo (y no lo cambió el principal).
CAMBIO_CON_CODIGO = "codigo_por_correo"


def nuevo_codigo_recuperacion() -> str:
    """«4821 0937»: así se lee en el correo."""
    digitos = "".join(secrets.choice("0123456789") for _ in range(DIGITOS_RECUPERACION))
    return f"{digitos[:4]} {digitos[4:]}"


def normalizar_codigo_recuperacion(escrito: str) -> str:
    """Solo los dígitos: «4821 0937», «4821-0937» o «48210937» → «48210937»."""
    return re.sub(r"\D", "", escrito)

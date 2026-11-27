"""Contraseña de Administración (P18). Temporal en esta etapa: se guarda solo su hash en api/.env y, cada 3 intentos
fallidos, hay que esperar 5 min, luego 10 min y después 1 h (decisión del equipo, 26/11). Lógica pura."""

import base64
import hashlib
import hmac
import secrets
import time
from collections.abc import Callable

_N, _R, _P = 2**14, 8, 1


def generar_hash(clave: str) -> str:
    """`scrypt:N:r:p:sal:hash`, con sal nueva cada vez. Sin `$`: Docker Compose los toma como variables al leer
    api/.env y el hash llegaría roto a la API."""
    sal = secrets.token_bytes(16)
    derivada = hashlib.scrypt(clave.encode(), salt=sal, n=_N, r=_R, p=_P, dklen=32)
    b64 = lambda b: base64.b64encode(b).decode()  # noqa: E731
    return f"scrypt:{_N}:{_R}:{_P}:{b64(sal)}:{b64(derivada)}"


def verificar(clave: str, guardado: str) -> bool:
    try:
        separador = ":" if guardado.startswith("scrypt:") else "$"  # el primer formato (P18 paso B) usaba $
        tipo, n, r, p, sal, esperado = guardado.split(separador)
        if tipo != "scrypt":
            return False
        derivada = hashlib.scrypt(
            clave.encode(), salt=base64.b64decode(sal), n=int(n), r=int(r), p=int(p), dklen=len(base64.b64decode(esperado))
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(derivada, base64.b64decode(esperado))


class BloqueoIntentos:
    """Cuenta los intentos fallidos seguidos. Cada `por_bloque` fallos obliga a esperar el siguiente plazo de
    `esperas_min` (el último se repite). Un acierto reinicia todo. Tiempo real (no el reloj de la demo)."""

    def __init__(self, esperas_min: tuple[float, ...] = (5, 10, 60), por_bloque: int = 3, tiempo: Callable[[], float] = time.monotonic):
        self._esperas = esperas_min
        self._por_bloque = por_bloque
        self._tiempo = tiempo
        self.fallos = 0
        self._hasta = 0.0

    def espera_restante(self) -> float:
        """Segundos que faltan para poder intentar de nuevo (0 si ya se puede)."""
        return max(0.0, self._hasta - self._tiempo())

    def intentos_restantes(self) -> int:
        return self._por_bloque - self.fallos % self._por_bloque

    def fallo(self) -> float:
        """Registra un fallo; devuelve la espera que empieza (0 si todavía quedan intentos)."""
        self.fallos += 1
        if self.fallos % self._por_bloque:
            return 0.0
        bloque = self.fallos // self._por_bloque
        espera = self._esperas[min(bloque, len(self._esperas)) - 1] * 60
        self._hasta = self._tiempo() + espera
        return espera

    def acierto(self) -> None:
        self.fallos = 0
        self._hasta = 0.0

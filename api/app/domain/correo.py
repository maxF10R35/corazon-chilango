"""Correos (P23, CLAUDE.md regla 10): se acepta cualquier correo con forma de correo, para probar con los del equipo;
la semilla y las pruebas siguen con `@ejemplo.com`, que nunca se manda por un servidor de correo real."""

import re

MAXIMO = 120
DOMINIO_FICTICIO = "@ejemplo.com"
# Lo común de un correo, sin pretender cubrir todo el estándar: usuario@dominio.tld, sin espacios.
_CORREO = re.compile(r"[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}")


def normalizar_correo(escrito: str) -> str:
    """« Ana.Perez@Gmail.com » → «ana.perez@gmail.com». ValueError si no tiene forma de correo."""
    limpio = escrito.strip().lower()
    if len(limpio) > MAXIMO or not _CORREO.fullmatch(limpio):
        raise ValueError("correo")
    return limpio


def es_ficticio(correo: str) -> bool:
    return correo.strip().lower().endswith(DOMINIO_FICTICIO)

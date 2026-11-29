"""Teléfonos (P20 #42, P22 #57, docs/09 §2): se escriben con 10 dígitos, sin «+52» ni espacios, y se guardan así
(`5512345678`). Desde P22 se acepta cualquier celular de 10 dígitos (CLAUDE.md regla 10: probar solo con el número
propio del equipo; la semilla y las pruebas siguen con `55 0000 00xx`)."""

import re

_DIEZ = re.compile(r"[1-9]\d{9}")
_ESPACIOS = re.compile(r"[ \t]+")


def normalizar_telefono(escrito: str) -> str:
    """«5512345678», « 55 1234 5678 » o «+52 55 1234 5678» → «5512345678». ValueError si no son 10 dígitos (con o sin
    el +52 adelante); no se aceptan guiones, letras ni un primer dígito 0."""
    limpio = _ESPACIOS.sub("", escrito.strip())
    if limpio.startswith("+52"):
        limpio = limpio[3:]
    if not _DIEZ.fullmatch(limpio):
        raise ValueError("telefono")
    return limpio


def sin_lada_internacional(guardado: str) -> str:
    """Para convertir lo guardado antes de P22 («+52 55 0000 0441» → «5500000441»). Si no lo reconoce, lo deja igual."""
    try:
        return normalizar_telefono(guardado)
    except ValueError:
        return guardado

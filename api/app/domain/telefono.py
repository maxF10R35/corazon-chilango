"""P20 (#42, docs/09 §2): el teléfono de un contacto nuevo se escribe con 10 dígitos, sin espacios, y se guarda con el
formato de la semilla (`+52 55 0000 0441`). En la demo solo se aceptan números ficticios (CLAUDE.md, regla 10)."""

import re

_FICTICIO = re.compile(r"550000\d{4}")
_ESPACIOS = re.compile(r"[ \t]+")


def normalizar_telefono(escrito: str) -> str:
    """«5500000441», « 55 0000 0441 » o «+52 55 0000 0441» → «+52 55 0000 0441». ValueError si no son 10 dígitos
    ficticios (con o sin el +52 adelante)."""
    limpio = _ESPACIOS.sub("", escrito.strip())
    if limpio.startswith("+52"):
        limpio = limpio[3:]
    if not _FICTICIO.fullmatch(limpio):
        raise ValueError("telefono")
    return f"+52 {limpio[:2]} {limpio[2:6]} {limpio[6:]}"

"""Normalización de texto para léxicos y clasificador. El texto solo vive en memoria durante el turno."""

import re
import unicodedata

_SIGNOS = re.compile(r"[¿?¡!.;:\"()]")
_ESPACIOS = re.compile(r"\s+")


def normalizar(texto: str) -> str:
    """Minúsculas, sin acentos, sin signos de puntuación (salvo comas) y espacios simples.
    Igual que la implementación de referencia de tools/eval_lexico_crisis.py."""
    texto = unicodedata.normalize("NFD", texto.lower())
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    texto = _SIGNOS.sub(" ", texto)
    return _ESPACIOS.sub(" ", texto).strip()

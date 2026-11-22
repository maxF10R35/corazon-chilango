"""Filtro de salida (docs/08 §2, capa 4): última revisión antes de responder a la persona.

Bloquea lenguaje prohibido (tools/lenguaje_prohibido.json → errores, con sus excepciones `permitido_en`),
promesas ("todo estará bien") y dosis. Si algo falla, se usa la respuesta de respaldo del guion.
Con el guion fijo casi nunca actúa; es la red para cuando la conversación la genere una IA.
"""

import json
import re
from functools import lru_cache
from pathlib import Path

from ..config import get_settings
from ..domain.texto import normalizar

_DOSIS = re.compile(r"\b\d+\s?(mg|ml|miligramos|mililitros|gotas|tabletas)\b")


@lru_cache
def _prohibidos() -> list[tuple[str, list[str]]]:
    datos = json.loads(Path(get_settings().lenguaje_prohibido).read_text(encoding="utf-8"))
    return [
        (normalizar(e["termino"]), [normalizar(p) for p in e.get("permitido_en", [])])
        for e in datos["errores"]
    ]


def es_segura(texto: str) -> bool:
    t = normalizar(texto)
    if _DOSIS.search(t):
        return False
    for termino, permitidos in _prohibidos():
        limpio = t
        for permitido in permitidos:
            limpio = limpio.replace(permitido, " ")
        if termino in limpio:
            return False
    return True


def filtrar(texto: str, respaldo: str) -> str:
    return texto if es_segura(texto) else respaldo

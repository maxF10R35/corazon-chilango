"""Intención del turno y confirmación sí/no (lexico_clasificador.json → intenciones).

Las intenciones se buscan por **palabra completa** (así "si" no coincide dentro de "siempre").
"""

import re
from enum import StrEnum
from functools import lru_cache

from ..archivos_semilla import leer_json_semilla
from .texto import normalizar


class Intencion(StrEnum):
    PLATICAR = "platicar"
    DESAHOGO = "desahogo"
    PEDIR_RECOMENDACION = "pedir_recomendacion"
    R1_SOLICITUD_AVISO = "R1_solicitud_aviso"
    AGREGAR_CONTACTO = "agregar_contacto"  # P07: "agrega a Fer" → R5 con confirmación
    RECHAZO_AVISO = "rechazo_aviso"
    REVOCAR = "revocar"
    RECORDATORIO = "recordatorio"
    PLAN_CONTACTO_PROPIO = "plan_contacto_propio"
    QUEJA_AUTONOMIA = "queja_autonomia"  # solo la detecta el clasificador con IA
    CIERRE = "cierre"


# Si un turno tiene varias, gana la primera de esta lista.
_PRIORIDAD = (
    Intencion.RECHAZO_AVISO,
    Intencion.REVOCAR,
    Intencion.AGREGAR_CONTACTO,
    Intencion.R1_SOLICITUD_AVISO,
    Intencion.RECORDATORIO,
    Intencion.PEDIR_RECOMENDACION,
    Intencion.PLAN_CONTACTO_PROPIO,
    Intencion.DESAHOGO,
    Intencion.CIERRE,
)


def palabra_completa(frase: str) -> re.Pattern[str]:
    return re.compile(rf"\b{re.escape(normalizar(frase))}\b")


@lru_cache
def _patrones() -> dict[str, list[re.Pattern[str]]]:
    intenciones = leer_json_semilla("lexico_clasificador.json")["intenciones"]
    return {clave: [palabra_completa(f) for f in frases] for clave, frases in intenciones.items()}


def detectar_intencion(texto_normalizado: str) -> Intencion:
    patrones = _patrones()
    for intencion in _PRIORIDAD:
        if any(rx.search(texto_normalizado) for rx in patrones.get(intencion.value, [])):
            return intencion
    return Intencion.PLATICAR


def es_confirmacion(texto: str) -> bool | None:
    """True si dice que sí, False si dice que no, None si no queda claro. Gana lo que dice primero."""
    t = normalizar(texto)
    patrones = _patrones()

    def primera(clave: str) -> int | None:
        posiciones = [m.start() for rx in patrones[clave] for m in rx.finditer(t)]
        return min(posiciones) if posiciones else None

    si, no = primera("confirmacion_si"), primera("confirmacion_no")
    if si is None and no is None:
        return None
    if no is None or (si is not None and si < no):
        return True
    return False

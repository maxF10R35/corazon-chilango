"""Seudonimización reversible para el modo con IA (auditoría de privacidad, hallazgo 1; docs/08 §2).

Cifrar no sirve aquí: el modelo necesita leer la frase en claro para entenderla, así que habría que
descifrarla antes de enviarla y el proveedor vería los nombres de todos modos. En cambio, antes de enviar
un turno se cambian los nombres y apodos por fichas sin significado (`[PERSONA]`, `[FAMILIAR_1]`…) y al
proveedor solo se le describe el parentesco de cada ficha. Al recibir la respuesta se devuelven los nombres.
La tabla de equivalencias (`mapa`) vive solo en memoria durante el turno y nunca se envía ni se guarda.
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass

from .familiares import FamiliarConocido, nombres_de
from .texto import normalizar

PERSONA = "[PERSONA]"

_VARIANTES = {"a": "aá", "e": "eé", "i": "ií", "o": "oó", "u": "uúü", "n": "nñ"}


@dataclass(frozen=True)
class Seudonimizado:
    texto: str
    mapa: dict[str, str]  # ficha → nombre real; solo en memoria


def ficha_familiar(posicion: int) -> str:
    return f"[FAMILIAR_{posicion}]"


def _patron(nombre: str) -> re.Pattern[str]:
    """Coincide con el nombre sin importar acentos ni mayúsculas, como palabra completa."""
    partes = []
    for letra in normalizar(nombre):
        if letra in _VARIANTES:
            partes.append(f"[{_VARIANTES[letra]}]")
        elif letra == " ":
            partes.append(r"\s+")
        else:
            partes.append(re.escape(letra))
    return re.compile(rf"\b{''.join(partes)}\b", re.IGNORECASE)


def seudonimizar(
    texto: str, nombres_persona: str | Sequence[str], familiares: Sequence[FamiliarConocido]
) -> Seudonimizado:
    if isinstance(nombres_persona, str):
        nombres_persona = [nombres_persona]
    reemplazos: list[tuple[str, str]] = [(n, PERSONA) for n in nombres_persona]
    mapa = {PERSONA: nombres_persona[0]} if nombres_persona else {}
    for posicion, familiar in enumerate(familiares, start=1):
        ficha = ficha_familiar(posicion)
        mapa[ficha] = familiar.nombre_pila
        reemplazos += [(nombre, ficha) for nombre in nombres_de(familiar)]
    # Primero los más largos: "compadre toño" antes que "toño".
    for nombre, ficha in sorted(reemplazos, key=lambda r: len(r[0]), reverse=True):
        texto = _patron(nombre).sub(ficha, texto)
    return Seudonimizado(texto, mapa)


# Datos que la persona puede decir en voz alta y que no deben salir a un proveedor (auditoría de privacidad de P16).
_CORREO = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_TELEFONO = re.compile(r"\+?\d[\d \t().-]{5,}\d")
_DIRECCION = re.compile(
    r"\b(?:calle|avenida|av\.?|calzada|privada|cerrada|andador|callej[oó]n|boulevard|blvd\.?|carretera)\s+"
    r"[^\d,.;:]{1,40}?\s*(?:n[uú]m(?:ero)?\.?\s*|#\s*)?\d+[a-zA-Z]?\b",
    re.IGNORECASE,
)


def ocultar_datos(texto: str) -> str:
    """Cambia correos, teléfonos (7 o más dígitos) y direcciones sencillas por fichas antes de enviar el texto.
    Los nombres de otras personas no se detectan con reglas sencillas: es un riesgo declarado (docs/08 §7)."""
    texto = _CORREO.sub("[CORREO]", texto)
    texto = _TELEFONO.sub(lambda m: "[TELEFONO]" if sum(c.isdigit() for c in m.group()) >= 7 else m.group(), texto)
    return _DIRECCION.sub("[DIRECCION]", texto)


def reidentificar(texto: str, mapa: dict[str, str]) -> str:
    for ficha, nombre in mapa.items():
        texto = texto.replace(ficha, nombre)
    return texto


def contexto_familiares(familiares: Sequence[FamiliarConocido]) -> list[dict[str, str]]:
    """Lo único que el proveedor sabe de la familia: una ficha y un parentesco por persona."""
    return [
        {"ficha": ficha_familiar(posicion), "parentesco": familiar.parentesco}
        for posicion, familiar in enumerate(familiares, start=1)
    ]

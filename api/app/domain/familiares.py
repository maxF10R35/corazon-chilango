"""Resolver al familiar mencionado en un turno (docs/09 §1): nombre, apodo o parentesco.

Caso A: coincide con un familiar autorizado · B: nombra a alguien que no está en la lista ·
D: ambiguo (dos coincidencias) · NINGUNA: no menciona a nadie. El caso C (sin ningún familiar) lo
decide quien llama. El nombre mencionado solo vive en memoria; se guarda únicamente si la persona
confirma una R5 (excepción aprobada, docs/02).
"""

import re
from collections.abc import Sequence
from dataclasses import dataclass
from enum import StrEnum
from functools import lru_cache

from ..archivos_semilla import leer_json_semilla
from .texto import normalizar


class CasoMencion(StrEnum):
    A = "A"
    B = "B"
    D = "D"
    NINGUNA = "ninguna"


@dataclass(frozen=True)
class FamiliarConocido:
    id: str
    nombre_pila: str
    parentesco: str
    apodos: tuple[str, ...] = ()


@dataclass(frozen=True)
class Mencion:
    caso: CasoMencion
    familiar_id: str | None = None
    opciones: tuple[str, ...] = ()
    nombre_mencionado: str | None = None


# Palabras que pueden seguir a un parentesco y no son un nombre ("mi hija llamó ayer"). Lo que pase este
# filtro solo se guarda si la persona confirma la R5 (auditoría de privacidad, hallazgo 2).
_NO_ES_NOMBRE = {
    # artículos, pronombres, preposiciones y conectores
    "que", "me", "te", "se", "le", "les", "lo", "los", "la", "las", "el", "nos", "a", "y", "o", "u", "e",
    "de", "del", "en", "para", "por", "con", "sin", "no", "ni", "si", "ya", "mi", "mis", "su", "sus",
    "es", "pero", "aunque", "porque", "pues", "como", "cuando", "donde", "quien", "mas", "muy",
    # adverbios y tiempo
    "tambien", "tampoco", "hoy", "ayer", "manana", "ahora", "luego", "siempre", "nunca", "todavia",
    "casi", "mucho", "poco", "bien", "mal", "aqui", "alla", "seguido", "nomas",
    # verbos frecuentes en la plática
    "esta", "estan", "estuvo", "anda", "anduvo", "va", "fue", "vino", "viene", "vienen", "llego",
    "salio", "sale", "regreso", "llamo", "llama", "llamara", "hablo", "habla", "hablara", "dice",
    "dijo", "trabaja", "estudia", "vive", "tiene", "tuvo", "quiere", "puede", "sabe", "hace", "hizo",
    "come", "comio", "duerme", "visita", "visito", "cumple", "dile", "avisale",
}


@lru_cache
def _equivalencias() -> dict[str, set[str]]:
    datos = leer_json_semilla("apodos.json")["equivalencias"]
    return {normalizar(nombre): {normalizar(a) for a in apodos} for nombre, apodos in datos.items()}


@lru_cache
def _parentescos() -> re.Pattern[str]:
    lista = leer_json_semilla("lexico_clasificador.json")["familiares"]["parentescos"]
    opciones = "|".join(sorted((re.escape(normalizar(p)) for p in lista), key=len, reverse=True))
    return re.compile(rf"\b(?:mi|el|la|al|a mi|del|de mi)\s+({opciones})\b(?:\s+([a-zñ]+))?")


def nombres_de(familiar: FamiliarConocido) -> set[str]:
    nombres = {normalizar(familiar.nombre_pila)} | {normalizar(a) for a in familiar.apodos}
    equivalencias = _equivalencias()
    for nombre, apodos in equivalencias.items():
        if nombre in nombres or nombres & apodos:
            nombres |= {nombre} | apodos
    return nombres


def _menciona(t: str, nombre: str) -> bool:
    return re.search(rf"\b{re.escape(nombre)}\b", t) is not None


def resolver_mencion(texto: str, familiares: Sequence[FamiliarConocido]) -> Mencion:
    t = normalizar(texto)
    por_nombre = [f.id for f in familiares if any(_menciona(t, n) for n in nombres_de(f))]
    if len(por_nombre) == 1:
        return Mencion(CasoMencion.A, familiar_id=por_nombre[0])
    if len(por_nombre) > 1:
        return Mencion(CasoMencion.D, opciones=tuple(por_nombre))

    m = _parentescos().search(t)
    if m is None:
        return Mencion(CasoMencion.NINGUNA)
    parentesco, nombre = m.group(1), m.group(2)
    if nombre in _NO_ES_NOMBRE:
        nombre = None
    if nombre is not None:
        # "mi nieta Fer": nombra a alguien que no coincide con nadie de la lista.
        return Mencion(CasoMencion.B, nombre_mencionado=nombre.capitalize())
    candidatos = [f.id for f in familiares if normalizar(f.parentesco) == parentesco]
    if len(candidatos) == 1:
        return Mencion(CasoMencion.A, familiar_id=candidatos[0])
    if len(candidatos) > 1:
        return Mencion(CasoMencion.D, opciones=tuple(candidatos))
    return Mencion(CasoMencion.NINGUNA)


# --- "Agrega a Fer" (P07): nombre sin parentesco para pedir que agreguen a alguien -----------------------

# Además de las palabras que no son nombre, las que tampoco nombran a la persona que se quiere agregar.
_NO_ES_NOMBRE_AGREGAR = _NO_ES_NOMBRE | {
    "alguien", "persona", "un", "una", "uno", "otra", "otro", "alguno", "alguna", "lista", "favor",
    "gente", "familiar", "nombre", "llamado", "llamada", "senora", "senor", "senorita",
}
_VERBOS_AGREGAR = {
    "agrega", "agregar", "agregas", "agregues", "agregala", "agregalo", "anade", "anadir", "anades", "anadas",
}
_PALABRA = re.compile(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+")
_VENTANA_AGREGAR = 4


@lru_cache
def _palabras_de_parentesco() -> set[str]:
    lista = leer_json_semilla("lexico_clasificador.json")["familiares"]["parentescos"]
    return {palabra for p in lista for palabra in normalizar(p).split()}


def _puede_ser_nombre(palabra: str) -> bool:
    n = normalizar(palabra)
    return len(n) >= 2 and n not in _NO_ES_NOMBRE_AGREGAR and n not in _palabras_de_parentesco()


def _como_nombre(palabra: str) -> str:
    return palabra[:1].upper() + palabra[1:].lower()


def nombre_para_agregar(texto: str) -> str | None:
    """"Agrega a Fer a mi lista" → "Fer": la primera palabra que puede ser nombre poco después del verbo.
    Solo vive en memoria; se guarda únicamente si la persona confirma la R5."""
    palabras = _PALABRA.findall(texto)
    for i, palabra in enumerate(palabras):
        if normalizar(palabra) in _VERBOS_AGREGAR:
            return next(
                (_como_nombre(p) for p in palabras[i + 1 : i + 1 + _VENTANA_AGREGAR] if _puede_ser_nombre(p)),
                None,
            )
    return None


def nombre_suelto(texto: str) -> str | None:
    """Respuesta corta a "¿A quién quiere agregar?" ("Fer", "Se llama Paty"). En respuestas largas no adivina."""
    palabras = _PALABRA.findall(texto)
    if not palabras or len(palabras) > 3:
        return None
    candidatos = [p for p in palabras if _puede_ser_nombre(p)]
    return _como_nombre(candidatos[-1]) if candidatos else None


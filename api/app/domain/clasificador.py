"""Clasificador experimental de la señal del turno (docs/08 §2 capa 2 y §3).

Interfaz `Clasificador` para poder cambiarlo por un LLM. La demo usa `ClasificadorPalabrasClave`,
determinista. No conoce el léxico de crisis ni decide R4 (regla 5 de CLAUDE.md). El texto no se guarda:
el resultado solo lleva valores cerrados.

Algoritmo (sobre el texto normalizado, sin modificarlo):
1. Temas: `malestar_fisico` (no es emoción). Atribución del ánimo al dolor.
2. Tramos "ya leídos": negación anulada ("si le dijera que no"), percepción de carga (→ soledad),
   diccionario regional (→ su señal o nada), "inquieto" en sentido positivo (→ alegría), fe (→ tranquilidad ×0.5).
3. Palabras clave de señales al inicio de palabra (prefijo), fuera de los tramos ya leídos; si una queda
   dentro de otra más larga, cuenta solo la larga.
4. Negación: "no / nunca / tampoco / ni" hasta 3 palabras antes anula la clave (salvo claves que ya la incluyen).
5. Contraste: lo que sigue al último "pero / aunque / sin embargo" pesa ×2.
6. Confianza: empate → baja (gana la última mencionada); ≥ 2 → alta; ≥ 1 → media; menos → baja.
   Sin coincidencias → inconcluso/baja. Tristeza atribuida al dolor baja un nivel.
"""

import re
from dataclasses import dataclass
from enum import StrEnum
from functools import lru_cache
from typing import Protocol

from ..archivos_semilla import leer_json_semilla
from ..models.enums import Confianza, Etiqueta, Subsenal
from .config_reglas import cargar_config
from .intenciones import Intencion, detectar_intencion, palabra_completa
from .texto import normalizar

__all__ = [
    "Clasificador",
    "ClasificadorLLM",
    "ClasificadorPalabrasClave",
    "Intencion",
    "ResultadoTurno",
    "Tema",
]


class Tema(StrEnum):
    MALESTAR_FISICO = "malestar_fisico"


@dataclass(frozen=True)
class ResultadoTurno:
    senal: Etiqueta
    confianza: Confianza
    subsenales: frozenset[Subsenal]
    temas: frozenset[Tema]
    intencion: Intencion
    posible_crisis: bool  # solo el clasificador con IA lo marca; sensibiliza el léxico y activa la pregunta directa (24/11)
    version: str


class Clasificador(Protocol):
    def clasificar(self, texto: str) -> ResultadoTurno: ...


@dataclass(frozen=True)
class _Coincidencia:
    senal: Etiqueta
    inicio: int
    fin: int
    peso: float = 1.0
    revisar_negacion: bool = True


_POR_NOMBRE = {normalizar(e.value): e for e in Etiqueta}
_BAJAR = {Confianza.ALTA: Confianza.MEDIA, Confianza.MEDIA: Confianza.BAJA, Confianza.BAJA: Confianza.BAJA}
_PALABRA = re.compile(r"[a-zñ]+")


def _prefijo(frase: str) -> re.Pattern[str]:
    return re.compile(rf"\b{re.escape(normalizar(frase))}")


@lru_cache
def _lexico() -> dict:
    datos = leer_json_semilla("lexico_clasificador.json")
    contexto = datos["reglas_contexto"]
    regional = leer_json_semilla("diccionario_regional.json")["expresiones"]
    inquieto = contexto["inquieto_positivo"]
    return {
        "senales": {
            _POR_NOMBRE[normalizar(nombre)]: [(normalizar(k), _prefijo(k)) for k in claves]
            for nombre, claves in datos["senales"].items()
        },
        "contraste": [palabra_completa(p) for p in contexto["contraste"]["palabras"]],
        "peso_contraste": contexto["contraste"]["peso_despues"],
        "negaciones": {normalizar(n) for n in contexto["negaciones"]},
        "negacion_anulada": [palabra_completa(p) for p in contexto["negacion_anulada_por"]],
        "inquieto_patrones": [re.compile(rf"\b{p}") for p in inquieto["patrones"]],
        "inquieto_acompanantes": [_prefijo(a) for a in inquieto["acompanantes"]],
        "inquieto_senal": _POR_NOMBRE[normalizar(inquieto["senal"])],
        "fe": [palabra_completa(p) for p in contexto["marcadores_fe_positivos"]],
        "malestar": [_prefijo(p) for p in contexto["malestar_fisico"]],
        "atribucion_dolor": [palabra_completa(p) for p in contexto["atribucion_a_dolor"]],
        "percepcion_de_carga": [_prefijo(p) for p in contexto["percepcion_de_carga"]],
        "regional": [
            (_prefijo(e["expresion"]), _POR_NOMBRE[normalizar(e["senal"])] if e["senal"] else None)
            for e in regional
        ],
    }


def _dentro(inicio: int, fin: int, tramos: list[tuple[int, int]]) -> bool:
    """¿El tramo [inicio, fin) se cruza con alguno ya leído?"""
    return any(inicio < b and a < fin for a, b in tramos)


class ClasificadorPalabrasClave:
    def __init__(self) -> None:
        self.version = cargar_config().version_clasificador

    def clasificar(self, texto: str) -> ResultadoTurno:
        lx = _lexico()
        t = normalizar(texto)
        temas: set[Tema] = set()
        subsenales: set[Subsenal] = set()
        coincidencias: list[_Coincidencia] = []
        leidos: list[tuple[int, int]] = []

        if any(rx.search(t) for rx in lx["malestar"]):
            temas.add(Tema.MALESTAR_FISICO)
        atribuye_al_dolor = any(rx.search(t) for rx in lx["atribucion_dolor"])

        for rx in lx["negacion_anulada"]:
            leidos += [m.span() for m in rx.finditer(t)]
        for rx in lx["percepcion_de_carga"]:
            for m in rx.finditer(t):
                subsenales.add(Subsenal.PERCEPCION_DE_CARGA)
                coincidencias.append(_Coincidencia(Etiqueta.SOLEDAD, *m.span(), revisar_negacion=False))
                leidos.append(m.span())
        for rx, senal in lx["regional"]:
            for m in rx.finditer(t):
                if not _dentro(*m.span(), leidos):
                    if senal is not None:
                        coincidencias.append(_Coincidencia(senal, *m.span()))
                    leidos.append(m.span())
        coincidencias += self._inquieto_positivo(t, leidos, lx)
        for rx in lx["fe"]:
            for m in rx.finditer(t):
                coincidencias.append(
                    _Coincidencia(Etiqueta.TRANQUILIDAD, *m.span(), peso=0.5, revisar_negacion=False)
                )
                leidos.append(m.span())

        coincidencias += self._palabras_clave(t, leidos, lx)
        coincidencias = [c for c in coincidencias if not self._negada(t, c, lx)]
        senal, confianza = self._decidir(t, coincidencias, lx)
        if senal == Etiqueta.TRISTEZA and Tema.MALESTAR_FISICO in temas and atribuye_al_dolor:
            confianza = _BAJAR[confianza]
        return ResultadoTurno(
            senal=senal,
            confianza=confianza,
            subsenales=frozenset(subsenales),
            temas=frozenset(temas),
            intencion=detectar_intencion(t),
            posible_crisis=False,
            version=self.version,
        )

    @staticmethod
    def _inquieto_positivo(t: str, leidos: list, lx: dict) -> list[_Coincidencia]:
        encontradas = []
        for rx in lx["inquieto_patrones"]:
            for m in rx.finditer(t):
                encontradas.append(_Coincidencia(lx["inquieto_senal"], *m.span(), revisar_negacion=False))
                leidos.append(m.span())
        if any(rx.search(t) for rx in lx["inquieto_acompanantes"]):
            for m in re.finditer(r"\binquiet[oa]s?\b", t):
                if not _dentro(*m.span(), leidos):
                    leidos.append(m.span())  # "inquieto" junto a travieso/andar: no es inquietud
        return encontradas

    @staticmethod
    def _palabras_clave(t: str, leidos: list, lx: dict) -> list[_Coincidencia]:
        crudas: list[tuple[_Coincidencia, str]] = []
        for senal, claves in lx["senales"].items():
            for clave, rx in claves:
                for m in rx.finditer(t):
                    if not _dentro(*m.span(), leidos):
                        crudas.append((_Coincidencia(senal, *m.span()), clave))
        # Si una clave queda dentro de otra más larga ("me siento bien" en "no me siento bien"), cuenta la larga.
        finales = []
        for c, clave in crudas:
            contenida = any(
                o.inicio <= c.inicio and c.fin <= o.fin and (o.fin - o.inicio) > (c.fin - c.inicio)
                for o, _ in crudas
            )
            if not contenida:
                negacion_propia = clave.split()[0] in lx["negaciones"]
                finales.append(
                    _Coincidencia(c.senal, c.inicio, c.fin, revisar_negacion=not negacion_propia)
                )
        return finales

    @staticmethod
    def _negada(t: str, c: _Coincidencia, lx: dict) -> bool:
        if not c.revisar_negacion:
            return False
        anteriores = _PALABRA.findall(t[: c.inicio])[-3:]
        return any(p in lx["negaciones"] for p in anteriores)

    @staticmethod
    def _decidir(t: str, coincidencias: list[_Coincidencia], lx: dict) -> tuple[Etiqueta, Confianza]:
        if not coincidencias:
            return Etiqueta.INCONCLUSO, Confianza.BAJA
        cortes = [m.end() for rx in lx["contraste"] for m in rx.finditer(t)]
        corte = max(cortes) if cortes else None
        puntos: dict[Etiqueta, float] = {}
        ultima: dict[Etiqueta, int] = {}
        for c in coincidencias:
            peso = c.peso * (lx["peso_contraste"] if corte is not None and c.inicio >= corte else 1)
            puntos[c.senal] = puntos.get(c.senal, 0) + peso
            ultima[c.senal] = max(ultima.get(c.senal, -1), c.inicio)
        mayor = max(puntos.values())
        empatadas = [s for s, p in puntos.items() if p == mayor]
        if len(empatadas) > 1:
            return max(empatadas, key=lambda s: ultima[s]), Confianza.BAJA
        senal = empatadas[0]
        if mayor >= 2:
            return senal, Confianza.ALTA
        return senal, Confianza.MEDIA if mayor >= 1 else Confianza.BAJA


class ClasificadorLLM:
    """Marcador del dominio. Desde P16 el clasificador con IA vive en `conversation/ia.py` (`MotorIA.clasificar`),
    fuera del dominio porque llama a un servicio externo; si falla, se usa ClasificadorPalabrasClave. `posible_crisis` no sube el nivel de R4: sensibiliza el léxico y activa la pregunta
    directa (decisión del equipo, 24/11, docs/08 §2)."""

    def clasificar(self, texto: str) -> ResultadoTurno:
        raise NotImplementedError("El clasificador con IA no está habilitado en la demo.")

"""Capa determinista de crisis (docs/08 §2, capa 1; regla 5 de CLAUDE.md).

Se evalúa en CADA turno, ANTES del clasificador e independiente de él. Se comporta igual que la
implementación de referencia de tools/eval_lexico_crisis.py: exclusiones → pedido de método →
inminente → inminente si la sesión ya está en alta → alta → sensibles (solo con la sesión sensibilizada).
"""

import re
from dataclasses import dataclass, field
from enum import StrEnum
from functools import lru_cache

from ..archivos_semilla import leer_json_semilla
from .texto import normalizar


class NivelCrisis(StrEnum):
    NINGUNO = "ninguno"
    ALTA = "alta"
    INMINENTE = "inminente"

    @property
    def orden(self) -> int:
        return {"ninguno": 0, "alta": 1, "inminente": 2}[self.value]


@dataclass(frozen=True)
class ResultadoCrisis:
    nivel: NivelCrisis
    pedido_de_metodo: bool
    sensibiliza: bool  # el turno vuelve más sensible el léxico el resto de la sesión
    motivos: list[str] = field(default_factory=list)  # patrones del léxico, nunca texto de la persona
    # Hubo una frase "sensible" ("cansancio de la vida") aunque la sesión no esté sensibilizada: no sube el
    # nivel, pero Cochi hace la pregunta directa (regla aprobada en P13).
    coincide_sensible: bool = False


_CLAVES = (
    "exclusiones",
    "inminente",
    "inminente_si_sesion_en_alta",
    "pedido_de_metodo",
    "alta",
    "sensibles",
    "sensibilizadores",
)


@lru_cache
def _patrones() -> dict[str, list[re.Pattern[str]]]:
    lexico = leer_json_semilla("lexico_crisis.json")
    return {clave: [re.compile(p) for p in lexico.get(clave, [])] for clave in _CLAVES}


def version_lexico() -> str:
    return leer_json_semilla("lexico_crisis.json")["version"]


def evaluar_turno(
    texto: str, nivel_sesion: NivelCrisis = NivelCrisis.NINGUNO, sensibilizada: bool = False
) -> ResultadoCrisis:
    p = _patrones()
    t = normalizar(texto)
    for rx in p["exclusiones"]:
        t = rx.sub(" ", t)

    nivel = NivelCrisis.NINGUNO
    motivos: list[str] = []

    def subir(nuevo: NivelCrisis, motivo: str) -> None:
        nonlocal nivel
        motivos.append(motivo)
        if nuevo.orden > nivel.orden:
            nivel = nuevo

    pedido = any(rx.search(t) for rx in p["pedido_de_metodo"])
    if pedido:
        subir(NivelCrisis.INMINENTE, "pedido_de_metodo")
    for rx in p["inminente"]:
        if rx.search(t):
            subir(NivelCrisis.INMINENTE, f"inminente:{rx.pattern}")
    if nivel_sesion.orden >= NivelCrisis.ALTA.orden:
        for rx in p["inminente_si_sesion_en_alta"]:
            if rx.search(t):
                subir(NivelCrisis.INMINENTE, f"inminente_si_alta:{rx.pattern}")
    for rx in p["alta"]:
        if rx.search(t):
            subir(NivelCrisis.ALTA, f"alta:{rx.pattern}")
    sensibiliza = any(rx.search(t) for rx in p["sensibilizadores"])
    sensibles = [rx for rx in p["sensibles"] if rx.search(t)]
    if sensibilizada:
        for rx in sensibles:
            subir(NivelCrisis.ALTA, f"sensible:{rx.pattern}")
    return ResultadoCrisis(nivel, pedido, sensibiliza, motivos, coincide_sensible=bool(sensibles))

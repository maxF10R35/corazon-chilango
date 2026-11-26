"""Proveedor de conversación (docs/08 §2, capa 3). La demo usa GuionDemo: textos fijos de
data/seed/conversacion_guion.json, sin LLM. En modo crisis se usan solo los textos de `crisis`.

Respuesta en modo normal (decisión aprobada en P04):
- Señales tranquilas (tranquilidad, alegría, nostalgia): reacción + un tema del banco, para seguir platicando.
- Señales difíciles: la frase empática completa de su señal, sin cambiar de tema.
- Percepción de carga o malestar físico: su respuesta por tema.
- Inconcluso o confianza baja: "Le escucho. ¿Me cuenta un poco más?".

Variedad (P16, decisión del equipo del 26/11): cada señal, el respaldo y la reacción sin consentimiento tienen 8
variantes. Se usan en orden y sin repetirse en la misma plática: la sesión solo recuerda cuántas veces usó cada
categoría (`vueltas`, números), nunca el texto. La primera variante es la de siempre.
"""

from datetime import datetime
from typing import Any, Protocol

from ..archivos_semilla import leer_json_semilla
from ..domain.clasificador import ResultadoTurno, Tema
from ..domain.texto import normalizar
from ..models.enums import Confianza, Etiqueta, Subsenal

TRANQUILAS = frozenset({Etiqueta.TRANQUILIDAD, Etiqueta.ALEGRIA, Etiqueta.NOSTALGIA})


class ProveedorConversacion(Protocol):
    def saludo(self, nombre: str, ahora: datetime) -> str: ...
    def respuesta(
        self, resultado: ResultadoTurno | None, indice_tema: int, vueltas: dict[str, int] | None = None
    ) -> tuple[str, bool]: ...
    def texto(self, clave: str, **valores: Any) -> str: ...
    def variante(self, clave: str, vueltas: dict[str, int]) -> str: ...
    def frases_sugeridas(self) -> tuple[str, ...]: ...


class GuionDemo:
    def __init__(self) -> None:
        self._g = leer_json_semilla("conversacion_guion.json")
        self._senales = {normalizar(k): k for k in self._g["respuestas_por_senal"]}

    def _nodo(self, clave: str) -> Any:
        nodo: Any = self._g
        for parte in clave.split("."):
            nodo = nodo[parte]
        return nodo

    def texto(self, clave: str, **valores: Any) -> str:
        """`clave` con puntos: "crisis.alta", "R1.confirmacion_inline". Si tiene variantes, la primera."""
        nodo = self._nodo(clave)
        if isinstance(nodo, list):
            nodo = nodo[0]
        return nodo.format(**valores) if valores else nodo

    def variante(self, clave: str, vueltas: dict[str, int]) -> str:
        """La siguiente variante de `clave` en esta plática (vuelve a empezar después de la última)."""
        nodo = self._nodo(clave)
        if not isinstance(nodo, list):
            return nodo
        vez = vueltas.get(clave, 0)
        vueltas[clave] = vez + 1
        return nodo[vez % len(nodo)]

    def _senal(self, senal: str, vueltas: dict[str, int]) -> str:
        return self.variante(f"respuestas_por_senal.{self._senales[normalizar(senal)]}", vueltas)

    def frases_sugeridas(self) -> tuple[str, ...]:
        return tuple(self._g["frases_sugeridas_demo"])

    def saludo(self, nombre: str, ahora: datetime) -> str:
        indice = 0 if 5 <= ahora.hour < 12 else 1 if 12 <= ahora.hour < 19 else 2
        return self._g["saludo"][indice].format(nombre=nombre)

    def tema(self, indice: int) -> str:
        temas = self._g["temas_para_continuar"]
        return temas[indice % len(temas)]

    def respuesta(
        self, resultado: ResultadoTurno | None, indice_tema: int, vueltas: dict[str, int] | None = None
    ) -> tuple[str, bool]:
        """Devuelve (texto, usó_un_tema). Sin resultado (sin consentimiento no se clasifica) solo escucha: sin saber
        cómo se siente, cambiar de tema podría minimizar una tristeza (revisión de lenguaje de P07)."""
        vueltas = {} if vueltas is None else vueltas
        if resultado is None:
            return self.variante("sin_consentimiento_reaccion", vueltas), False
        if Subsenal.PERCEPCION_DE_CARGA in resultado.subsenales:
            return self._g["respuestas_por_tema"]["percepcion_de_carga"], False
        senal = resultado.senal
        if resultado.confianza == Confianza.BAJA or senal == Etiqueta.INCONCLUSO:
            if Tema.MALESTAR_FISICO in resultado.temas:
                return self._g["respuestas_por_tema"]["malestar_fisico"], False
            return self._senal("inconcluso", vueltas), False
        if senal in TRANQUILAS:
            reaccion = self._senal(senal.value, vueltas).split("¿")[0].strip()
            return f"{reaccion} {self.tema(indice_tema)}", True
        return self._senal(senal.value, vueltas), False

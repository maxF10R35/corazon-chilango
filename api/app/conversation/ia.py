"""IA en la plática (P16, docs/08 §2): Cochi con Claude Sonnet 5.5 y clasificador con Claude Haiku 5.5.

La IA conversa; las reglas deciden. Este módulo solo habla con Claude y cuenta lo que gasta:
- Lo que se envía ya viene seudonimizado (nombres y apodos → fichas, `domain/seudonimos.py`) y nunca lleva el ID real.
- Cualquier falla (sin clave, sin red, tarda más de ⚙ 8 s, salida inválida, tope de gasto) devuelve None y quien
  llama usa el guion o el clasificador de palabras clave.
- PRIVACIDAD (regla 1): ni el texto enviado ni el recibido se registran. La contabilidad solo guarda cifras (llamadas,
  tokens, costo, motivos de respaldo, tiempos) y vive en memoria; la mostrará la pantalla de administración (P17).
"""

import logging
import re
import threading
import time
from collections import Counter, deque
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel

from ..config import get_settings

# USD por millón de tokens: entrada, escritura de caché (5 min), lectura de caché, salida.
# Fuente: platform.claude.com/docs/en/about-claude/pricing, consultada el 24/11/2026.
PRECIOS = {
    "claude-sonnet-5-5": (2.00, 2.50, 0.10, 10.00),
    "claude-haiku-5-5": (0.10, 0.125, 0.01, 0.50),
    "claude-opus-5-5": (4.00, 5.00, 0.20, 20.00),
}
# PRIVACIDAD: con DEBUG, el SDK escribe el cuerpo de cada pedido (con el texto de la plática). Se deja en advertencias.
for _registro in ("anthropic", "httpx"):
    logging.getLogger(_registro).setLevel(logging.WARNING)

ESFUERZO = "low"  # conversación y clasificación: la espera importa más que razonar a fondo
MAX_TOKENS = 4000
MAX_CARACTERES = 500  # ⚙ una respuesta más larga no se lee bien en voz alta: contesta el guion
MARCA_CRISIS = "[CRISIS]"
# Regla 5c: fuera de R1 (que confirma el guion), Cochi nunca ofrece avisar ni dice que avisó.
OFRECE_AVISAR = re.compile(r"\b(avis\w*|notific\w*|le dir[ée] a|les dir[ée] a|le llamar[ée])\b", re.IGNORECASE)

Senal = Literal["tranquilidad", "alegria", "nostalgia", "tristeza", "soledad", "inquietud", "enojo", "inconcluso"]
IntencionIA = Literal[
    "platicar", "desahogo", "pedir_recomendacion", "R1_solicitud_aviso", "rechazo_aviso", "revocar",
    "recordatorio", "plan_contacto_propio", "queja_autonomia", "cierre",
]


class FamiliarMencionado(BaseModel):
    ficha: str | None
    texto: str | None
    parentesco: str | None


class Clasificacion(BaseModel):
    """El esquema de prompts/conversacion/clasificador.md, validado por la API (salida estructurada)."""

    senal: Senal
    confianza: Literal["baja", "media", "alta"]
    subsenales: list[Literal["percepcion_de_carga"]]
    temas: list[Literal["malestar_fisico"]]
    intencion: IntencionIA
    familiar_mencionado: FamiliarMencionado | None
    evidencia: str
    posible_crisis: bool


@dataclass
class ContabilidadIA:
    """Solo cifras, en memoria. Se reinicia con la API."""

    llamadas: Counter = field(default_factory=Counter)  # por modelo
    tokens: Counter = field(default_factory=Counter)  # entrada, salida, caché
    usd: float = 0.0
    respaldos: Counter = field(default_factory=Counter)  # por motivo
    marcas: Counter = field(default_factory=Counter)  # posible_crisis, marca_crisis, filtro
    segundos: dict[str, deque] = field(default_factory=dict)  # los últimos tiempos por modelo
    _candado: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def registrar(self, modelo: str, uso: Any, segundos: float) -> float:
        entrada, escritura, lectura, salida = PRECIOS.get(modelo, PRECIOS["claude-sonnet-5-5"])
        escrita = getattr(uso, "cache_creation_input_tokens", 0) or 0
        leida = getattr(uso, "cache_read_input_tokens", 0) or 0
        usd = (uso.input_tokens * entrada + escrita * escritura + leida * lectura + uso.output_tokens * salida) / 1e6
        with self._candado:
            self.llamadas[modelo] += 1
            self.tokens.update(entrada=uso.input_tokens, salida=uso.output_tokens, cache_escrita=escrita, cache_leida=leida)
            self.usd += usd
            self.segundos.setdefault(modelo, deque(maxlen=200)).append(round(segundos, 2))
        return usd

    def respaldo(self, motivo: str) -> None:
        with self._candado:
            self.respaldos[motivo] += 1

    def marca(self, tipo: str) -> None:
        with self._candado:
            self.marcas[tipo] += 1


class MotorIA:
    """Habla con Claude. `cliente` se inyecta en las pruebas (sin costo); en la app se crea con la clave de api/.env."""

    def __init__(self, cliente: Any = None, activa: bool | None = None, contabilidad: ContabilidadIA | None = None):
        ajustes = get_settings()
        self._cliente = cliente
        self.cochi_activa = ajustes.cochi_ia if activa is None else activa  # interruptores (P17 los cambia)
        self.clasificador_activo = self.cochi_activa
        self.contabilidad = contabilidad or ContabilidadIA()

    # --- Estado --------------------------------------------------------------------------------------------------

    def _cliente_listo(self) -> Any:
        if self._cliente is None:
            ajustes = get_settings()
            if not ajustes.anthropic_api_key:
                return None
            import anthropic  # solo si la IA está prendida

            self._cliente = anthropic.Anthropic(api_key=ajustes.anthropic_api_key, max_retries=0)
        return self._cliente

    def tope_alcanzado(self) -> bool:
        return self.contabilidad.usd >= get_settings().ia_tope_usd

    def puede(self, cual: str) -> bool:
        """`cual`: "cochi" o "clasificador". Prendida, con clave y sin pasar del tope."""
        prendida = self.cochi_activa if cual == "cochi" else self.clasificador_activo
        if not prendida:
            return False
        if self.tope_alcanzado():
            self.contabilidad.respaldo("tope")
            return False
        if self._cliente_listo() is None:
            self.contabilidad.respaldo("sin_clave")
            return False
        return True

    # --- Llamadas ------------------------------------------------------------------------------------------------

    def clasificar(self, prompt: str) -> Clasificacion | None:
        modelo = get_settings().ia_modelo_clasificador
        inicio = time.perf_counter()
        try:
            r = self._cliente.messages.parse(
                model=modelo,
                max_tokens=MAX_TOKENS,
                messages=[{"role": "user", "content": prompt}],
                output_format=Clasificacion,
                output_config={"effort": ESFUERZO},
                timeout=get_settings().ia_espera_clasificador_s,
            )
        except Exception as error:  # red, tiempo, esquema: nunca se registra el contenido
            self.contabilidad.respaldo(f"clasificador_{_motivo(error)}")
            return None
        self.contabilidad.registrar(modelo, r.usage, time.perf_counter() - inicio)
        if r.parsed_output is None:
            self.contabilidad.respaldo("clasificador_salida_invalida")
            return None
        if r.parsed_output.posible_crisis:
            self.contabilidad.marca("posible_crisis")
        return r.parsed_output

    def responder(self, sistema: str, mensajes: list[dict[str, str]]) -> str | None:
        """La respuesta cruda de Cochi (con fichas), o None si hay que usar el guion."""
        modelo = get_settings().ia_modelo_cochi
        inicio = time.perf_counter()
        try:
            r = self._cliente.messages.create(
                model=modelo,
                max_tokens=MAX_TOKENS,
                system=sistema,
                messages=mensajes,
                output_config={"effort": ESFUERZO},
                cache_control={"type": "ephemeral"},
                timeout=get_settings().ia_espera_cochi_s,
            )
        except Exception as error:
            self.contabilidad.respaldo(f"cochi_{_motivo(error)}")
            return None
        self.contabilidad.registrar(modelo, r.usage, time.perf_counter() - inicio)
        texto = "".join(b.text for b in r.content if getattr(b, "type", "") == "text").strip()
        if not texto:
            self.contabilidad.respaldo("cochi_vacia")
            return None
        return texto


def _motivo(error: Exception) -> str:
    nombre = type(error).__name__.lower()
    if "timeout" in nombre:
        return "tiempo"
    if "connection" in nombre:
        return "red"
    if "validation" in nombre:
        return "salida_invalida"
    return "error"


def revisar_respuesta(texto: str) -> str | None:
    """Por qué una respuesta de Cochi no se puede usar (None si se puede). La marca de crisis va aparte."""
    if len(texto) > MAX_CARACTERES:
        return "larga"
    if OFRECE_AVISAR.search(texto):
        return "ofrece_avisar"
    return None


# --- Prompts ---------------------------------------------------------------------------------------------------------


def _plantilla(archivo: str) -> str:
    texto = (Path(get_settings().prompts_dir) / "conversacion" / archivo).read_text(encoding="utf-8")
    encontrado = re.search(r"```text\n(.*?)```", texto, re.S)
    if encontrado is None:
        raise ValueError(f"{archivo} no tiene el bloque ```text```")
    return encontrado.group(1)


def rellenar(texto: str, valores: dict[str, str]) -> str:
    for clave, valor in valores.items():
        texto = texto.replace("{" + clave + "}", valor)
    return texto


PROPIOS = ("nombre_preferido", "trato", "temas_que_alegran", "temas_sensibles", "diccionario_personal")


def sistema_cochi(ficha: dict[str, str], seudonimizar: Callable[[str], str]) -> str:
    """El prompt de sistema con lo que la persona confirmó de sí misma (docs/09 §3), también seudonimizado."""
    rasgos = [f"  - {campo}: {seudonimizar(valor)}" for campo, valor in ficha.items() if campo not in PROPIOS]
    return rellenar(
        _plantilla("cochi_sistema.md"),
        {
            "trato": ficha.get("trato", "usted"),
            "rasgos_confirmados": "\n".join(rasgos) or "  - (sin rasgos confirmados)",
            "temas_que_alegran": seudonimizar(ficha.get("temas_que_alegran", "(ninguno registrado)")),
            "temas_sensibles": seudonimizar(ficha.get("temas_sensibles", "(ninguno registrado)")),
            "diccionario_personal": seudonimizar(ficha.get("diccionario_personal", "(vacío)")),
        },
    )


def prompt_clasificador(texto: str, nivel_sesion: str, sensibilizada: bool, familiares: str, diccionario: str) -> str:
    return rellenar(
        _plantilla("clasificador.md"),
        {
            "nivel_sesion": nivel_sesion,
            "sensibilizada": str(sensibilizada).lower(),
            "familiares_seudonimizados": familiares,
            "diccionario_personal": diccionario,
            "texto": texto,
        },
    )

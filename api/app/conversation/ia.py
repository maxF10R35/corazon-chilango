"""IA en la plática (P16, docs/08 §2): Cochi con Claude Sonnet 5.5 y clasificador con Claude Haiku 5.5.

La IA conversa; las reglas deciden. Este módulo solo habla con Claude y cuenta lo que gasta:
- Lo que se envía ya viene seudonimizado (nombres y apodos → fichas, `domain/seudonimos.py`) y nunca lleva el ID real.
- Cualquier falla (sin clave, sin red, tarda más de ⚙ 8 s, salida inválida, tope de gasto) devuelve None y quien
  llama usa el guion o el clasificador de palabras clave.
- PRIVACIDAD (regla 1): ni el texto enviado ni el recibido se registran. La contabilidad solo guarda cifras (llamadas,
  tokens, costo, motivos de respaldo, tiempos). Desde P18 esas cifras también quedan en la base por día real
  (`ContadorDiario`, `volcar`), para la pantalla de administración y para el tope de gasto.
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
from sqlmodel import Session, col, func, select

from ..config import get_settings
from ..domain import clock
from ..models import ContadorDiario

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
    """Solo cifras. En memoria desde que arrancó la API (`usd`, contadores) y, desde P18, también en la base: cada
    evento queda pendiente y `volcar(db)` lo suma a `ContadorDiario` por día real, en la sesión de la petición."""

    llamadas: Counter = field(default_factory=Counter)  # por modelo
    tokens: Counter = field(default_factory=Counter)  # entrada, salida, caché
    usd: float = 0.0  # gastado desde que arrancó la API
    respaldos: Counter = field(default_factory=Counter)  # por motivo
    marcas: Counter = field(default_factory=Counter)  # posible_crisis, marca_crisis, filtro
    turnos: Counter = field(default_factory=Counter)  # ia | guion
    segundos: dict[str, deque] = field(default_factory=dict)  # los últimos tiempos por modelo
    usd_previo: float | None = None  # lo guardado en la base antes de arrancar (se lee en el primer `volcar`)
    ultima_ok: str | None = None  # hora real de la última respuesta de Claude (ISO)
    ultimo_error: tuple[str, str] | None = None  # (motivo, hora real ISO)
    _pendientes: list[tuple[Any, str, str, int, float, float]] = field(default_factory=list, repr=False)
    _candado: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def _anotar(self, categoria: str, clave: str, cantidad: int = 0, suma: float = 0.0, maximo: float = 0.0) -> None:
        """Llamar con el candado tomado. `clave` siempre es un valor cerrado (modelo, motivo, tipo), nunca texto."""
        self._pendientes.append((clock.ahora_real().date(), categoria, clave, cantidad, suma, maximo))

    def registrar(self, modelo: str, uso: Any, segundos: float) -> float:
        entrada, escritura, lectura, salida = PRECIOS.get(modelo, PRECIOS["claude-sonnet-5-5"])
        escrita = getattr(uso, "cache_creation_input_tokens", 0) or 0
        leida = getattr(uso, "cache_read_input_tokens", 0) or 0
        usd = (uso.input_tokens * entrada + escrita * escritura + leida * lectura + uso.output_tokens * salida) / 1e6
        with self._candado:
            self.llamadas[modelo] += 1
            tokens = {"entrada": uso.input_tokens, "salida": uso.output_tokens, "cache_escrita": escrita, "cache_leida": leida}
            self.tokens.update(tokens)
            self.usd += usd
            self.segundos.setdefault(modelo, deque(maxlen=200)).append(round(segundos, 2))
            self.ultima_ok = clock.ahora_real().isoformat()
            self._anotar("llamada", modelo, 1)
            self._anotar("usd", modelo, 0, usd)
            for clave, cantidad in tokens.items():
                self._anotar("tokens", clave, int(cantidad))
            self._anotar("segundos", modelo, 1, segundos, segundos)
        return usd

    def respaldo(self, motivo: str) -> None:
        with self._candado:
            self.respaldos[motivo] += 1
            self._anotar("respaldo", motivo, 1)

    def error(self, motivo: str) -> None:
        """Claude no respondió (red, tiempo, error): para el estado de la pantalla de administración."""
        with self._candado:
            self.ultimo_error = (motivo, clock.ahora_real().isoformat())

    def marca(self, tipo: str) -> None:
        with self._candado:
            self.marcas[tipo] += 1
            self._anotar("marca", tipo, 1)

    def turno(self, tipo: str) -> None:
        """`tipo`: "ia" si contestó Claude, "guion" si contestó el guion."""
        with self._candado:
            self.turnos[tipo] += 1
            self._anotar("turno", tipo, 1)

    def total_usd(self) -> float:
        """Para el tope: lo guardado antes de arrancar más lo gastado desde entonces."""
        return (self.usd_previo or 0.0) + self.usd

    def volcar(self, db: Session) -> None:
        """Suma lo pendiente a `ContadorDiario` (una fila por día, categoría y clave) y hace commit."""
        with self._candado:
            pendientes, self._pendientes = self._pendientes, []
        if self.usd_previo is None:
            guardado = db.exec(select(func.sum(ContadorDiario.suma)).where(ContadorDiario.categoria == "usd")).one()
            self.usd_previo = float(guardado or 0.0)
        if not pendientes:
            return
        juntos: dict[tuple[Any, str, str], list[float]] = {}
        for dia, categoria, clave, cantidad, suma, maximo in pendientes:
            acumulado = juntos.setdefault((dia, categoria, clave), [0, 0.0, 0.0])
            acumulado[0] += cantidad
            acumulado[1] += suma
            acumulado[2] = max(acumulado[2], maximo)
        for (dia, categoria, clave), (cantidad, suma, maximo) in juntos.items():
            fila = db.exec(
                select(ContadorDiario).where(
                    ContadorDiario.dia == dia, ContadorDiario.categoria == categoria, col(ContadorDiario.clave) == clave
                )
            ).first()
            if fila is None:
                fila = ContadorDiario(dia=dia, categoria=categoria, clave=clave)
            fila.cantidad += int(cantidad)
            fila.suma += suma
            fila.maximo = max(fila.maximo, maximo)
            db.add(fila)
        db.commit()


class MotorIA:
    """Habla con Claude. `cliente` se inyecta en las pruebas (sin costo); en la app se crea con la clave de api/.env."""

    def __init__(self, cliente: Any = None, activa: bool | None = None, contabilidad: ContabilidadIA | None = None):
        ajustes = get_settings()
        self._cliente = cliente
        # Valor de omisión de los interruptores: el de api/.env. Desde P18 manda la base (`AjusteSistema`), y cada plática
        # usa el valor que había al empezar (`ServicioConversacion.iniciar`).
        self.cochi_activa = ajustes.cochi_ia if activa is None else activa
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
        return self.contabilidad.total_usd() >= get_settings().ia_tope_usd

    def disponible(self) -> bool:
        """Con clave y sin pasar del tope (sin anotar respaldos): para avisarle a la persona si se usará la IA."""
        return not self.tope_alcanzado() and self._cliente_listo() is not None

    def puede(self, cual: str, prendida: bool | None = None) -> bool:
        """`cual`: "cochi" o "clasificador". Prendida (el interruptor de la plática, o el de omisión), con clave y sin
        pasar del tope."""
        if prendida is None:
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
            self.contabilidad.error(_motivo(error))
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
            self.contabilidad.error(_motivo(error))
            return None
        self.contabilidad.registrar(modelo, r.usage, time.perf_counter() - inicio)
        texto = "".join(b.text for b in r.content if getattr(b, "type", "") == "text").strip()
        if not texto:
            self.contabilidad.respaldo("cochi_vacia")
            return None
        return texto

    def probar(self) -> dict[str, Any]:
        """«Probar Claude» (P18): una llamada mínima al modelo del clasificador. Cuenta para el tope. Nunca lleva datos
        de una persona."""
        modelo = get_settings().ia_modelo_clasificador
        if self.tope_alcanzado():
            return {"ok": False, "motivo": "tope", "modelo": modelo}
        if self._cliente_listo() is None:
            return {"ok": False, "motivo": "sin_clave", "modelo": modelo}
        inicio = time.perf_counter()
        try:
            r = self._cliente.messages.create(
                model=modelo,
                max_tokens=16,
                messages=[{"role": "user", "content": "Responde solo con la palabra: listo"}],
                timeout=get_settings().ia_espera_clasificador_s,
            )
        except Exception as error:
            self.contabilidad.error(_motivo(error))
            return {"ok": False, "motivo": _motivo(error), "modelo": modelo}
        segundos = time.perf_counter() - inicio
        self.contabilidad.registrar(modelo, r.usage, segundos)
        return {"ok": True, "motivo": None, "modelo": modelo, "segundos": round(segundos, 2)}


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

"""Protocolo de crisis (docs/08 §4). El sistema toma el control: solo textos aprobados del guion.

- Nunca pregunta por el método; si lo piden, rechazo cálido.
- Invita a la persona a cambiar de lugar (no a manipular objetos).
- Línea de la Vida: máximo 2 menciones por sesión; se vuelve a mencionar solo si el nivel sube.
- Dice que avisó solo si de verdad se avisó (sin `aviso_en_crisis` usa los textos `*_sin_aviso`).
- Una retractación nunca cancela el aviso.
"""

from dataclasses import dataclass

from ..domain.intenciones import Intencion
from ..domain.lexico_crisis import NivelCrisis
from .guion import GuionDemo


@dataclass(frozen=True)
class TurnoCrisis:
    nivel_anterior: NivelCrisis
    nivel: NivelCrisis
    pedido_de_metodo: bool
    intencion: Intencion | None
    avisado: bool
    contacto: str | None
    nombre: str
    malestar: bool
    menciones_linea_vida: int
    max_menciones: int


def responder(g: GuionDemo, t: TurnoCrisis) -> tuple[str, int]:
    """Devuelve (texto, menciones de la Línea de la Vida acumuladas en la sesión)."""
    partes: list[str] = []
    subio = t.nivel.orden > t.nivel_anterior.orden
    if t.pedido_de_metodo:
        partes.append(g.texto("crisis.rechazo_metodo", nombre=t.nombre))

    if subio and t.nivel == NivelCrisis.ALTA:
        if t.avisado:
            partes.append(g.texto("crisis.alta", nombre=t.nombre, contacto=t.contacto))
        else:
            partes.append(g.texto("crisis.alta_sin_aviso", nombre=t.nombre))
        if t.malestar:
            partes.append(g.texto("crisis.apoyo_dolor"))
        partes.append(g.texto("crisis.pregunta_ideas"))
    elif subio and t.nivel == NivelCrisis.INMINENTE:
        clave = "crisis.inminente" if t.avisado else "crisis.inminente_sin_aviso"
        partes.append(g.texto(clave, nombre=t.nombre))
        partes.append(g.texto("crisis.pregunta_seguridad"))
        partes.append(g.texto("crisis.cambio_de_lugar"))
        partes.append(g.texto("crisis.emergencia"))
    elif not t.pedido_de_metodo:
        if t.intencion == Intencion.CIERRE:
            partes.append(g.texto("crisis.cierre_crisis", nombre=t.nombre))
        elif t.nivel == NivelCrisis.INMINENTE:
            # Mientras dure el nivel inminente, cada turno repite la guía de seguridad (docs/08 §4).
            clave = "crisis.inminente" if t.avisado else "crisis.inminente_sin_aviso"
            partes.append(g.texto(clave, nombre=t.nombre))
            partes.append(g.texto("crisis.cambio_de_lugar"))
            partes.append(g.texto("crisis.emergencia"))
        elif t.intencion == Intencion.RECHAZO_AVISO and t.avisado:
            partes.append(g.texto("crisis.retractacion"))
        else:
            partes.append(g.texto("crisis.boton"))

    menciones = t.menciones_linea_vida
    if subio and menciones < t.max_menciones:
        partes.append(g.texto("crisis.linea_vida"))
        menciones += 1
    return " ".join(partes), menciones

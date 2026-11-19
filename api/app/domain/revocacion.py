"""Revocación de compartir_familiar (docs/01 §7). Lógica pura: no guarda nada, devuelve qué guardar."""

from dataclasses import dataclass
from datetime import datetime

from ..models import Consentimiento, EventoAlerta
from ..models.enums import Regla, TipoConsentimiento
from .contexto import ESTADOS_ABIERTOS, ContextoPersona
from .estados import EventoTransicion, transicionar

MOTIVO = "La persona dejó de compartir"


@dataclass
class ResultadoRevocacion:
    consentimiento: Consentimiento
    eventos: list[EventoAlerta]


def revocar_compartir(ctx: ContextoPersona, actor_id: str, ahora: datetime) -> ResultadoRevocacion:
    """Agrega una fila nueva al historial y cierra las alertas abiertas R1, R2, R3 y R5.
    Una R4 abierta **no** se cierra: la cierra una persona, con motivo."""
    anterior = ctx.consentimiento(TipoConsentimiento.COMPARTIR_FAMILIAR)
    fila = Consentimiento(
        persona_id=ctx.persona_id,
        tipo=TipoConsentimiento.COMPARTIR_FAMILIAR,
        vigente=False,
        otorgado_en=anterior.otorgado_en if anterior else None,
        vence_en=anterior.vence_en if anterior else None,
        revocado_en=ahora,
    )
    ctx.consentimientos.append(fila)

    eventos: list[EventoAlerta] = []
    for alerta in ctx.alertas:
        if alerta.estado in ESTADOS_ABIERTOS and alerta.regla != Regla.R4:
            eventos += transicionar(alerta, EventoTransicion.REVOCAR, actor_id, ahora, motivo=MOTIVO)
    return ResultadoRevocacion(fila, eventos)

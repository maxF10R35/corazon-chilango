"""Cambios de estado de un vínculo (docs/02 §1 y docs/09 §2). Lógica pura.

solicitud_pendiente ──aprobar──► autorizado (al final de la jerarquía)
solicitud_pendiente ──rechazar─► revocado
aceptado (activó su cuenta) ──autorizar (la persona lo confirma, p. ej. por voz)──► autorizado
autorizado ──revocar──► revocado (sale de la jerarquía)
"""

from collections.abc import Sequence
from datetime import datetime
from enum import StrEnum

from ..models import Vinculo
from ..models.enums import EstadoVinculo as EV


class Decision(StrEnum):
    APROBAR = "aprobar"
    RECHAZAR = "rechazar"
    AUTORIZAR = "autorizar"
    REVOCAR = "revocar"


class CambioInvalido(ValueError):
    pass


_DESDE = {
    Decision.APROBAR: EV.SOLICITUD_PENDIENTE,
    Decision.RECHAZAR: EV.SOLICITUD_PENDIENTE,
    Decision.AUTORIZAR: EV.ACEPTADO,
    Decision.REVOCAR: EV.AUTORIZADO,
}


def siguiente_orden(vinculos: Sequence[Vinculo]) -> int:
    ordenes = [v.orden for v in vinculos if v.orden is not None and v.estado == EV.AUTORIZADO]
    return max(ordenes, default=0) + 1


def decidir(
    vinculo: Vinculo,
    decision: Decision,
    vinculos: Sequence[Vinculo],
    ahora: datetime,
    *,
    verbal: bool = False,
) -> Vinculo:
    if vinculo.estado != _DESDE[decision]:
        raise CambioInvalido(f"No se puede {decision} un vínculo en estado {vinculo.estado}.")
    if decision in (Decision.APROBAR, Decision.AUTORIZAR):
        vinculo.orden = siguiente_orden(vinculos)
        vinculo.estado = EV.AUTORIZADO
        if verbal:
            vinculo.confirmacion_verbal_en = ahora
    else:
        vinculo.orden = None
        vinculo.estado = EV.REVOCADO
    vinculo.fecha_estado = ahora
    return vinculo

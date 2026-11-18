"""Vigencia de consentimientos (docs/01 §7). Lógica pura: recibe la hora, no la consulta."""

from collections.abc import Iterable
from datetime import datetime

from ..models import Consentimiento
from ..models.enums import TipoConsentimiento


def esta_vigente(consentimiento: Consentimiento, ahora: datetime) -> bool:
    """Vigente = la persona lo otorgó, no lo revocó y no ha vencido según el reloj."""
    if not consentimiento.vigente or consentimiento.otorgado_en is None:
        return False
    if consentimiento.revocado_en is not None and consentimiento.revocado_en <= ahora:
        return False
    return consentimiento.vence_en is None or consentimiento.vence_en > ahora


def vigente_por_tipo(
    consentimientos: Iterable[Consentimiento], tipo: TipoConsentimiento, ahora: datetime
) -> bool:
    """Con historial, manda la fila más reciente de ese tipo."""
    del_tipo = [c for c in consentimientos if c.tipo == tipo]
    if not del_tipo:
        return False
    ultimo = max(del_tipo, key=lambda c: c.id or 0)
    return esta_vigente(ultimo, ahora)

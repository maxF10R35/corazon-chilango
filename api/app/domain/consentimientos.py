"""Vigencia de consentimientos (docs/01 §7). Lógica pura: recibe la hora, no la consulta."""

from collections.abc import Iterable
from datetime import datetime, timedelta

from ..models import Consentimiento
from ..models.enums import TipoConsentimiento


def esta_vigente(consentimiento: Consentimiento, ahora: datetime) -> bool:
    """Vigente = la persona lo otorgó, no lo revocó y no ha vencido según el reloj."""
    if not consentimiento.vigente or consentimiento.otorgado_en is None:
        return False
    if consentimiento.revocado_en is not None and consentimiento.revocado_en <= ahora:
        return False
    return consentimiento.vence_en is None or consentimiento.vence_en > ahora


def ultimo_por_tipo(
    consentimientos: Iterable[Consentimiento], tipo: TipoConsentimiento
) -> Consentimiento | None:
    """Con historial manda la fila más reciente: mayor id y, sin id, la última de la lista."""
    del_tipo = [(c.id or 0, posicion, c) for posicion, c in enumerate(consentimientos) if c.tipo == tipo]
    if not del_tipo:
        return None
    return max(del_tipo, key=lambda t: (t[0], t[1]))[2]


def vigente_por_tipo(
    consentimientos: Iterable[Consentimiento], tipo: TipoConsentimiento, ahora: datetime
) -> bool:
    ultimo = ultimo_por_tipo(consentimientos, tipo)
    return ultimo is not None and esta_vigente(ultimo, ahora)


def otorgar(
    consentimientos: list[Consentimiento],
    persona_id: str,
    tipo: TipoConsentimiento,
    ahora: datetime,
    vigencia_dias: int,
) -> Consentimiento:
    """Historial: cada cambio es una fila nueva (docs/02 §1)."""
    fila = Consentimiento(
        persona_id=persona_id,
        tipo=tipo,
        vigente=True,
        otorgado_en=ahora,
        vence_en=ahora + timedelta(days=vigencia_dias),
    )
    consentimientos.append(fila)
    return fila


def revocar(
    consentimientos: list[Consentimiento], persona_id: str, tipo: TipoConsentimiento, ahora: datetime
) -> Consentimiento:
    anterior = ultimo_por_tipo(consentimientos, tipo)
    fila = Consentimiento(
        persona_id=persona_id,
        tipo=tipo,
        vigente=False,
        otorgado_en=anterior.otorgado_en if anterior else None,
        vence_en=anterior.vence_en if anterior else None,
        revocado_en=ahora,
    )
    consentimientos.append(fila)
    return fila


def declinar(
    consentimientos: list[Consentimiento], persona_id: str, tipo: TipoConsentimiento
) -> Consentimiento:
    """Un "no" en la configuración inicial (D13): fila sin otorgar y sin fechas, como las de la semilla.
    Así queda registrado que la persona respondió, aunque no haya nada que revocar."""
    fila = Consentimiento(persona_id=persona_id, tipo=tipo, vigente=False)
    consentimientos.append(fila)
    return fila


def configuracion_pendiente(consentimientos: Iterable[Consentimiento]) -> bool:
    """Primer uso: la persona todavía no ha respondido ningún permiso (ni sí ni no)."""
    return not any(True for _ in consentimientos)

from datetime import datetime

from ..domain import clock


def iso(fecha: datetime | None) -> str | None:
    """Fechas en ISO con la zona de CDMX. La app arma las frases ("vence en 5 h") con es-MX.ts."""
    return clock.en_cdmx(fecha).isoformat() if fecha else None

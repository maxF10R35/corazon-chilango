"""Recordatorios y tomas (docs/02 §1). Sin dosis: solo nombre y hora. Lógica pura."""

from collections.abc import Sequence
from datetime import datetime, timedelta

from ..models import Medicamento, TomaMedicamento
from .clock import en_cdmx


def proximo_recordatorio(
    medicamentos: Sequence[Medicamento], ahora: datetime
) -> tuple[Medicamento, datetime] | None:
    local = en_cdmx(ahora)
    activos = sorted((m for m in medicamentos if m.activo), key=lambda m: m.hora)
    if not activos:
        return None
    for m in activos:
        cuando = local.replace(hour=m.hora.hour, minute=m.hora.minute, second=0, microsecond=0)
        if cuando > local:
            return m, cuando
    primero = activos[0]
    manana = local + timedelta(days=1)
    return primero, manana.replace(hour=primero.hora.hour, minute=primero.hora.minute, second=0, microsecond=0)


def tomas_de_hoy(
    medicamentos: Sequence[Medicamento], tomas: Sequence[TomaMedicamento], ahora: datetime
) -> dict[str, int]:
    """"Tomas confirmadas: 2 de 3 hoy" (docs/04 §2), como datos."""
    hoy = en_cdmx(ahora).date()
    activos = {m.id for m in medicamentos if m.activo}
    confirmadas = {
        t.medicamento_id
        for t in tomas
        if t.confirmada and t.medicamento_id in activos and en_cdmx(t.fecha).date() == hoy
    }
    return {"confirmadas": len(confirmadas), "programadas": len(activos)}

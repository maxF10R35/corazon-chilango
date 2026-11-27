"""Recordatorios y tomas (docs/02 §1). Sin dosis: solo nombre y hora. Lógica pura."""

import re
from collections.abc import Sequence
from datetime import datetime, timedelta

from ..models import Medicamento, TomaMedicamento
from ..models.enums import EstadoMedicamento as EM
from .clock import en_cdmx

MAX_NOMBRE = 60
# «Sin dosis» (docs/02 §1): un número seguido de una unidad o forma («50 mg», «2 tabletas»). Un número solo, como en
# «Vitamina B12» u «Omega 3», sí se permite.
_DOSIS = re.compile(
    r"\d+([.,/]\d+)?\s*(mg|mcg|µg|g|gr|ml|cc|ui|unidad(es)?|gotas?|tabletas?|pastillas?|c[aá]psulas?|cucharad(a|as|itas?)|sobres?)\b",
    re.IGNORECASE,
)


class CambioDeMedicamentoInvalido(ValueError):
    pass


def validar_nombre(nombre: str) -> str:
    """El nombre limpio, o ValueError con el motivo: «vacio», «largo» o «dosis»."""
    limpio = " ".join(nombre.split())
    if not limpio:
        raise ValueError("vacio")
    if len(limpio) > MAX_NOMBRE:
        raise ValueError("largo")
    if _DOSIS.search(limpio):
        raise ValueError("dosis")
    return limpio


def fijar_estado(m: Medicamento, estado: EM, ahora: datetime) -> None:
    m.estado = estado
    m.activo = estado == EM.ACTIVO
    m.fecha_estado = ahora


_DESDE = {EM.ACTIVO: (EM.PROPUESTO,), EM.RECHAZADO: (EM.PROPUESTO,), EM.RETIRADO: (EM.ACTIVO,)}


def cambiar_estado(m: Medicamento, estado: EM, ahora: datetime) -> None:
    """Confirmar (propuesto → activo), rechazar (propuesto → rechazado) o quitar (activo → retirado)."""
    if m.estado not in _DESDE.get(estado, ()):
        raise CambioDeMedicamentoInvalido(f"{m.estado} → {estado}")
    fijar_estado(m, estado, ahora)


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

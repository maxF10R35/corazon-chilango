"""Jerarquía de contactos (docs/01 §4): familiares aceptados por `orden` y al final Coordinación."""

from collections.abc import Iterable
from dataclasses import dataclass

from ..models import Vinculo
from ..models.enums import EstadoVinculo, TipoResponsable


@dataclass(frozen=True)
class Responsable:
    tipo: TipoResponsable
    id: str


def construir_cadena(
    vinculos: Iterable[Vinculo], coordinador_id: str | None, escalamiento_vigente: bool
) -> list[Responsable]:
    aceptados = sorted(
        (v for v in vinculos if v.estado == EstadoVinculo.ACEPTADO and v.orden is not None),
        key=lambda v: v.orden,
    )
    cadena = [Responsable(TipoResponsable.FAMILIAR, v.familiar_id) for v in aceptados]
    if escalamiento_vigente and coordinador_id:
        cadena.append(Responsable(TipoResponsable.COORDINACION, coordinador_id))
    return cadena

"""Jerarquía de contactos (docs/01 §4): familiares autorizados por `orden` y al final Coordinación.
Un contacto `aceptado` (activó su cuenta) no entra hasta que la persona lo autoriza (docs/09 §2)."""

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
    autorizados = sorted(
        (v for v in vinculos if v.estado == EstadoVinculo.AUTORIZADO and v.orden is not None),
        key=lambda v: v.orden,
    )
    cadena = [Responsable(TipoResponsable.FAMILIAR, v.familiar_id) for v in autorizados]
    if escalamiento_vigente and coordinador_id:
        cadena.append(Responsable(TipoResponsable.COORDINACION, coordinador_id))
    return cadena

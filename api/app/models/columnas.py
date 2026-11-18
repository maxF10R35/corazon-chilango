from enum import Enum
from typing import Any

from sqlalchemy import Column
from sqlalchemy import Enum as SAEnum
from sqlmodel import Field


def _valores(enum_cls: type[Enum]) -> list[str]:
    return [str(miembro.value) for miembro in enum_cls]


def campo_enum(enum_cls: type[Enum], *, nullable: bool = False, **kwargs: Any) -> Any:
    """Columna que guarda el VALOR del enum ("En revisión"), no su nombre (EN_REVISION)."""
    tipo = SAEnum(
        enum_cls,
        values_callable=_valores,
        native_enum=False,
        validate_strings=True,
        length=40,
    )
    return Field(sa_column=Column(tipo, nullable=nullable), **kwargs)

"""CRM: personas, familiares, vínculos, consentimientos y coordinación (docs/02 §1).

Fechas con zona horaria: se guardan en UTC y el reloj las da en hora de CDMX (domain/clock.py).
"""

from datetime import datetime

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, SQLModel

from .columnas import campo_enum
from .enums import EstadoVinculo, TipoConsentimiento


class Persona(SQLModel, table=True):
    id: str = Field(primary_key=True)  # seudónimo, p. ej. "P-0012"
    alias: str
    nombre_pila: str
    edad: int
    alcaldia: str
    telefono: str  # ficticio: +52 55 0000 0xxx
    pausa_hasta: datetime | None = None
    activa: bool = True


class Familiar(SQLModel, table=True):
    id: str = Field(primary_key=True)  # p. ej. "F-ANA"
    nombre_pila: str
    telefono: str


class Vinculo(SQLModel, table=True):
    """Identificado por la pareja persona + familiar. `orden` 1 = principal; único por persona."""

    __table_args__ = (UniqueConstraint("persona_id", "orden", name="uq_vinculo_orden"),)

    persona_id: str = Field(foreign_key="persona.id", primary_key=True)
    familiar_id: str = Field(foreign_key="familiar.id", primary_key=True)
    parentesco: str
    orden: int | None = None  # nulo mientras no esté aceptado
    estado: EstadoVinculo = campo_enum(EstadoVinculo)
    fecha_estado: datetime


class Consentimiento(SQLModel, table=True):
    """Historial: cada cambio es una fila nueva. `vigente` es lo que marcó la persona;
    la vigencia real se calcula con el reloj (domain/consentimientos.py)."""

    id: int | None = Field(default=None, primary_key=True)  # clave técnica (aprobada en P02)
    persona_id: str = Field(foreign_key="persona.id", index=True)
    tipo: TipoConsentimiento = campo_enum(TipoConsentimiento)
    vigente: bool
    otorgado_en: datetime | None = None
    vence_en: datetime | None = None
    revocado_en: datetime | None = None


class Coordinador(SQLModel, table=True):
    id: str = Field(primary_key=True)  # p. ej. "C-COY01"
    nombre: str
    horario_cobertura: str

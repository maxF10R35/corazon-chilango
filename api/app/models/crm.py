"""CRM: personas, familiares, vínculos, consentimientos, coordinación y ficha (docs/02 §1).

Fechas con zona horaria: se guardan en UTC y el reloj las da en hora de CDMX (domain/clock.py).
"""

from datetime import datetime

from sqlalchemy import JSON, Column, Index, UniqueConstraint
from sqlmodel import Field, SQLModel

from .columnas import campo_enum
from .enums import (
    AltaPor,
    CampoFicha,
    EstadoRasgo,
    EstadoVinculo,
    OrigenRasgo,
    TipoConsentimiento,
    TipoResponsable,
)


class Persona(SQLModel, table=True):
    id: str = Field(primary_key=True)  # seudónimo, p. ej. "P-0012"
    alias: str
    nombre_pila: str
    edad: int | None = None  # P21: el registro en la app no la pide
    alcaldia: str
    telefono: str  # ficticio: +52 55 0000 0xxx
    pausa_hasta: datetime | None = None
    activa: bool = True
    # Contacto para momentos difíciles (R4 alta): un familiar o Coordinación.
    contacto_dificil_tipo: TipoResponsable | None = campo_enum(
        TipoResponsable, nullable=True, default=None
    )
    contacto_dificil_id: str | None = None
    # Solo con consentimiento domicilio_emergencia; solo lo ve Coordinación en R4 inminente.
    domicilio_emergencia: str | None = None


class Familiar(SQLModel, table=True):
    """El contacto (pieza 3 de la retroalimentación docente, P24): existe una sola vez, identificado por su teléfono.
    Lo que depende de cada persona mayor (parentesco, apodos, el nombre con que lo dio de alta) vive en el vínculo."""

    # Único también en las bases anteriores, salvo que traigan repetidos (db.migrar lo reporta y no los fusiona).
    __table_args__ = (Index("ux_familiar_telefono", "telefono", unique=True),)

    id: str = Field(primary_key=True)  # semilla: «F-ANA»; los nuevos (P24): «F-» y 8 caracteres sin el nombre
    nombre_pila: str
    telefono: str  # 10 dígitos
    correo: str | None = None


class Vinculo(SQLModel, table=True):
    """Identificado por la pareja persona + familiar. `orden` 1 = principal; único por persona.
    Solo `autorizado` recibe datos y entra a la jerarquía."""

    __table_args__ = (UniqueConstraint("persona_id", "orden", name="uq_vinculo_orden"),)

    persona_id: str = Field(foreign_key="persona.id", primary_key=True)
    familiar_id: str = Field(foreign_key="familiar.id", primary_key=True)
    parentesco: str
    orden: int | None = None  # nulo mientras no esté autorizado
    estado: EstadoVinculo = campo_enum(EstadoVinculo)
    alta_por: AltaPor = campo_enum(AltaPor, default=AltaPor.PERSONA)
    confirmacion_verbal_en: datetime | None = None
    fecha_estado: datetime
    # P24: cómo lo llama esta persona (para que Cochi lo reconozca) y el nombre con que lo dio de alta, que es el que
    # ve ella mientras el familiar no acepta (no revela cómo lo registró alguien más).
    apodos: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False, server_default="[]"))
    nombre_dado: str | None = None


class TokenActivacion(SQLModel, table=True):
    """Enlace de activación de un solo uso. Nunca se guarda el token en claro."""

    id: int | None = Field(default=None, primary_key=True)
    familiar_id: str = Field(foreign_key="familiar.id", index=True)
    persona_id: str | None = Field(default=None, foreign_key="persona.id")  # P24: el vínculo que activa
    hash_token: str
    expira_en: datetime
    usado_en: datetime | None = None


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


class RasgoFicha(SQLModel, table=True):
    """Cómo le gusta platicar a la persona. Solo los `confirmado` llegan a Cochi.
    `valor` es una frase aprobada, nunca un fragmento literal de una plática."""

    id: int | None = Field(default=None, primary_key=True)
    persona_id: str = Field(foreign_key="persona.id", index=True)
    campo: CampoFicha = campo_enum(CampoFicha)
    valor: str
    origen: OrigenRasgo = campo_enum(OrigenRasgo)
    estado: EstadoRasgo = campo_enum(EstadoRasgo)
    editado_por: str | None = None
    confirmado_en: datetime | None = None

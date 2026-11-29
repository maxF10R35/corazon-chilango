"""TPS: sesiones, eventos, alertas, acciones y medicamentos (docs/02 §1).

Privacidad (CLAUDE.md §3, regla 1): `Sesion` NO tiene ningún campo de texto de la conversación.
"""

from datetime import datetime, time

from sqlalchemy import JSON, Column, Integer
from sqlmodel import Field, SQLModel

from .columnas import campo_enum
from .enums import (
    Confianza,
    EstadoMedicamento,
    EstadoAlerta,
    Etiqueta,
    NivelAlerta,
    Regla,
    ReglaAlerta,
    TipoAccion,
    TipoEventoTecnico,
    TipoResponsable,
)


class Sesion(SQLModel, table=True):
    """Una fila por plática. Sin texto."""

    id: int | None = Field(default=None, primary_key=True)
    persona_id: str = Field(foreign_key="persona.id", index=True)
    inicio: datetime
    fin: datetime
    duracion_seg: int
    consentimiento_aplicado: bool
    etiqueta: Etiqueta = campo_enum(Etiqueta)
    confianza: Confianza = campo_enum(Confianza)
    # Solo valores de la enumeración Subsenal; nunca texto libre.
    subsenales: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    senal_apertura: Etiqueta | None = campo_enum(Etiqueta, nullable=True, default=None)
    senal_cierre: Etiqueta | None = campo_enum(Etiqueta, nullable=True, default=None)
    hubo_malestar_fisico: bool = False  # solo para la línea base; sin detalle
    version_clasificador: str
    experimental: bool = True
    corregida_por_persona: bool = False
    regla_alerta: ReglaAlerta = campo_enum(ReglaAlerta, default=ReglaAlerta.NINGUNA)
    alerta_id: int | None = Field(default=None, foreign_key="alerta.id")


class EventoTecnico(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    persona_id: str = Field(foreign_key="persona.id", index=True)
    fecha: datetime
    tipo: TipoEventoTecnico = campo_enum(TipoEventoTecnico)
    motivo: str


class Alerta(SQLModel, table=True):
    """Una sola alerta de bienestar (R1–R4) abierta por persona; el nivel solo sube.
    R5 (solicitud administrativa) va aparte y no usa nivel. El plazo se calcula, no se guarda."""

    id: int | None = Field(default=None, primary_key=True)
    persona_id: str = Field(foreign_key="persona.id", index=True)
    regla: Regla = campo_enum(Regla)
    nivel: NivelAlerta | None = Field(default=None, sa_column=Column(Integer, nullable=True))
    # Primera persona cuando no es el orden 1: R1 familiar nombrado, R4 alta contacto para momentos
    # difíciles (familiar o Coordinación); R5 a quién se pide agregar el contacto.
    familiar_objetivo_id: str | None = None
    # Familiares que la recibieron fuera de turno (R1 nombrando a alguien con la alerta ya abierta).
    notificados_adicionales: list[str] = Field(
        default_factory=list, sa_column=Column(JSON, nullable=False)
    )
    # P23: quiénes ya quedaron avisados por aviso push (familiares y Coordinación), para no repetirlo.
    avisados_push: list[str] = Field(default_factory=list, sa_column=Column(JSON, nullable=False))
    estado: EstadoAlerta = campo_enum(EstadoAlerta)
    # Nulos solo en "Pendiente de seguimiento humano" sin consentimiento de escalamiento.
    responsable_tipo: TipoResponsable | None = campo_enum(
        TipoResponsable, nullable=True, default=None
    )
    responsable_id: str | None = None
    posicion_cadena: int = 0
    inicio_responsable: datetime
    creada_en: datetime
    cerrada_en: datetime | None = None
    cerrada_por: str | None = None
    motivo_cierre: str | None = None


class EventoAlerta(SQLModel, table=True):
    """Bitácora no borrable. de_estado = a_estado en reasignaciones y subidas de nivel."""

    id: int | None = Field(default=None, primary_key=True)
    alerta_id: int = Field(foreign_key="alerta.id", index=True)
    de_estado: EstadoAlerta | None = campo_enum(EstadoAlerta, nullable=True, default=None)
    a_estado: EstadoAlerta = campo_enum(EstadoAlerta)
    fecha: datetime
    actor_id: str
    motivo: str | None = None


class AccionFamiliar(SQLModel, table=True):
    """No editable. También la registra Coordinación."""

    id: int | None = Field(default=None, primary_key=True)
    alerta_id: int = Field(foreign_key="alerta.id", index=True)
    actor_id: str
    tipo: TipoAccion = campo_enum(TipoAccion)
    nota: str | None = None
    fecha: datetime


class Medicamento(SQLModel, table=True):
    """Sin dosis. Solo recordatorio. `activo` va siempre de la mano con `estado` (activo ⇔ estado activo); las
    columnas de P19 se agregan al arrancar en bases que ya existían (db.migrar)."""

    id: int | None = Field(default=None, primary_key=True)
    persona_id: str = Field(foreign_key="persona.id", index=True)
    nombre: str
    hora: time
    activo: bool = True
    estado: EstadoMedicamento = campo_enum(EstadoMedicamento, default=EstadoMedicamento.ACTIVO)
    propuesto_por: str | None = None  # familiar principal que lo propuso; la persona lo confirma (regla 5c)
    fecha_estado: datetime | None = None


class TomaMedicamento(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    medicamento_id: int = Field(foreign_key="medicamento.id", index=True)
    fecha: datetime
    confirmada: bool

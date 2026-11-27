"""Administración (P18, docs/02 §1): interruptores para todos y cifras de uso de la IA.

No son datos de la demo: «Reiniciar datos» no los borra (seed.py). Privacidad: solo valores cerrados y números,
nunca texto de una plática.
"""

from datetime import date, datetime

from sqlalchemy import UniqueConstraint
from sqlmodel import Field, SQLModel


class AjusteSistema(SQLModel, table=True):
    """Un interruptor para todos. Solo se agregan filas: el valor vigente es la última de cada clave, y cada fila es
    también el registro del cambio (quién y cuándo)."""

    id: int | None = Field(default=None, primary_key=True)
    clave: str = Field(index=True)  # "cochi_ia" | "clasificador_ia"
    valor: bool
    fecha: datetime  # hora real (clock.ahora_real)
    actor_id: str


class ContadorDiario(SQLModel, table=True):
    """Cifras de uso por día real. `clave` sale de una lista cerrada (el modelo, el motivo, ia/guion), nunca de lo que
    se dijo."""

    __table_args__ = (UniqueConstraint("dia", "categoria", "clave"),)

    id: int | None = Field(default=None, primary_key=True)
    dia: date = Field(index=True)
    categoria: str  # turno | llamada | tokens | usd | respaldo | marca | segundos
    clave: str
    cantidad: int = 0
    suma: float = 0.0
    maximo: float = 0.0


TABLAS_DEL_SISTEMA = ("ajustesistema", "contadordiario")

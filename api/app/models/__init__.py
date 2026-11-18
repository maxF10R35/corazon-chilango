"""Modelo de datos. Importar este paquete registra todas las tablas en SQLModel.metadata."""

from .crm import Consentimiento, Coordinador, Familiar, Persona, Vinculo
from .tps import (
    AccionFamiliar,
    Alerta,
    EventoAlerta,
    EventoTecnico,
    Medicamento,
    Sesion,
    TomaMedicamento,
)

__all__ = [
    "AccionFamiliar",
    "Alerta",
    "Consentimiento",
    "Coordinador",
    "EventoAlerta",
    "EventoTecnico",
    "Familiar",
    "Medicamento",
    "Persona",
    "Sesion",
    "TomaMedicamento",
    "Vinculo",
]

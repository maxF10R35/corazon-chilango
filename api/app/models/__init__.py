"""Modelo de datos. Importar este paquete registra todas las tablas en SQLModel.metadata."""

from .crm import (
    Consentimiento,
    Coordinador,
    Familiar,
    Persona,
    RasgoFicha,
    TokenActivacion,
    Vinculo,
)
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
    "RasgoFicha",
    "Sesion",
    "TokenActivacion",
    "TomaMedicamento",
    "Vinculo",
]

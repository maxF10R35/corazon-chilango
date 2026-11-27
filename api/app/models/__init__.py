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
from .sistema import AjusteSistema, ContadorDiario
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
    "AjusteSistema",
    "ContadorDiario",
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

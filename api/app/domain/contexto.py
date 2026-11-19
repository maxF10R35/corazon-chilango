"""Todo lo que el dominio necesita saber de una persona, ya leído de la BD (sin consultas aquí)."""

from dataclasses import dataclass, field
from datetime import datetime

from ..models import AccionFamiliar, Alerta, Consentimiento, Persona, Sesion, Vinculo
from ..models.enums import EstadoAlerta, TipoConsentimiento
from .cadena import Responsable, construir_cadena
from .consentimientos import ultimo_por_tipo, vigente_por_tipo

ESTADOS_ABIERTOS = frozenset(
    {
        EstadoAlerta.NUEVA,
        EstadoAlerta.NOTIFICADA,
        EstadoAlerta.EN_REVISION,
        EstadoAlerta.SIN_RESPUESTA,
        EstadoAlerta.PENDIENTE_SEGUIMIENTO_HUMANO,
    }
)


@dataclass
class ContextoPersona:
    persona: Persona
    vinculos: list[Vinculo] = field(default_factory=list)
    consentimientos: list[Consentimiento] = field(default_factory=list)
    sesiones: list[Sesion] = field(default_factory=list)
    alertas: list[Alerta] = field(default_factory=list)
    acciones: list[AccionFamiliar] = field(default_factory=list)
    coordinador_id: str | None = None

    @property
    def persona_id(self) -> str:
        return self.persona.id

    def vigente(self, tipo: TipoConsentimiento, ahora: datetime) -> bool:
        return vigente_por_tipo(self.consentimientos, tipo, ahora)

    def compartir_vigente(self, ahora: datetime) -> bool:
        return self.vigente(TipoConsentimiento.COMPARTIR_FAMILIAR, ahora)

    def consentimiento(self, tipo: TipoConsentimiento) -> Consentimiento | None:
        return ultimo_por_tipo(self.consentimientos, tipo)

    def cadena(self, ahora: datetime) -> list[Responsable]:
        escalamiento = self.vigente(TipoConsentimiento.ESCALAMIENTO_COORDINACION, ahora)
        return construir_cadena(self.vinculos, self.coordinador_id, escalamiento)

    def vinculo_de(self, familiar_id: str) -> Vinculo | None:
        return next((v for v in self.vinculos if v.familiar_id == familiar_id), None)

    @property
    def alerta_abierta(self) -> Alerta | None:
        """Regla de operación: hay como máximo una alerta abierta por persona."""
        return next((a for a in self.alertas if a.estado in ESTADOS_ABIERTOS), None)

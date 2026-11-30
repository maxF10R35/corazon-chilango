"""Todo lo que el dominio necesita saber de una persona, ya leído de la BD (sin consultas aquí)."""

from dataclasses import dataclass, field
from datetime import datetime

from ..models import AccionFamiliar, Alerta, Consentimiento, Persona, Sesion, Vinculo
from ..models.enums import EstadoAlerta, Regla, TipoAccion, TipoConsentimiento, TipoResponsable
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
    historial_borrado_en: datetime | None = None  # P07: la persona borró sus señales
    registrada_por: str | None = None  # P21 (modo real): quién creó su cuenta (ella misma o un cuidador)
    persona_entro: bool = False  # P21: ya aceptó el aviso en la app (termina la espera del cuidador)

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
        """Jerarquía de la persona: familiares autorizados por `orden` y al final Coordinación."""
        escalamiento = self.vigente(TipoConsentimiento.ESCALAMIENTO_COORDINACION, ahora)
        return construir_cadena(self.vinculos, self.coordinador_id, escalamiento)

    def familiares(self, ahora: datetime) -> list[Responsable]:
        return [r for r in self.cadena(ahora) if r.tipo == TipoResponsable.FAMILIAR]

    def cadena_para(self, alerta: Alerta, ahora: datetime) -> list[Responsable]:
        """La cadena de una alerta empieza con su `familiar_objetivo_id` (familiar nombrado en R1,
        contacto para momentos difíciles en R4 alta) y sigue la jerarquía sin repetirlo."""
        cadena = self.cadena(ahora)
        objetivo = next((r for r in cadena if r.id == alerta.familiar_objetivo_id), None)
        if objetivo is None:
            return cadena
        return [objetivo] + [r for r in cadena if r != objetivo]

    def contacto_dificil(self, ahora: datetime) -> Responsable | None:
        """Contacto para momentos difíciles, solo si hoy puede recibir el aviso (familiar autorizado,
        o Coordinación con consentimiento de escalamiento)."""
        if self.persona.contacto_dificil_id is None:
            return None
        return next((r for r in self.cadena(ahora) if r.id == self.persona.contacto_dificil_id), None)

    def no_pueden(self, alerta: Alerta) -> set[str]:
        """#69: quienes marcaron «No puedo atender» en esta alerta; al pasarla, se les salta."""
        return {
            a.actor_id for a in self.acciones if a.alerta_id == alerta.id and a.tipo == TipoAccion.NO_PUEDO_ATENDER
        }

    def vinculo_de(self, familiar_id: str) -> Vinculo | None:
        return next((v for v in self.vinculos if v.familiar_id == familiar_id), None)

    @property
    def alerta_abierta(self) -> Alerta | None:
        """Hay como máximo una alerta de **bienestar** (R1–R4) abierta por persona. R5 va aparte."""
        return next(
            (a for a in self.alertas if a.estado in ESTADOS_ABIERTOS and a.regla != Regla.R5), None
        )

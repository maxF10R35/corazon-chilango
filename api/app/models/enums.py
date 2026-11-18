"""Enumeraciones del modelo (docs/02 §1 y docs/01). Se guardan en la BD por su valor."""

from enum import IntEnum, StrEnum


class EstadoVinculo(StrEnum):
    SOLICITUD_PENDIENTE = "solicitud_pendiente"
    AUTORIZADO = "autorizado"
    ACEPTADO = "aceptado"
    REVOCADO = "revocado"


class TipoConsentimiento(StrEnum):
    COMPARTIR_FAMILIAR = "compartir_familiar"
    MEDICAMENTOS = "medicamentos"
    UBICACION = "ubicacion"
    ESCALAMIENTO_COORDINACION = "escalamiento_coordinacion"


class Etiqueta(StrEnum):
    """Taxonomía emocional del MVP (docs/01 §8)."""

    TRANQUILIDAD = "tranquilidad"
    ALEGRIA = "alegría"
    NOSTALGIA = "nostalgia"
    TRISTEZA = "tristeza"
    SOLEDAD = "soledad"
    INQUIETUD = "inquietud"
    ENOJO = "enojo"
    INCONCLUSO = "inconcluso"


class Confianza(StrEnum):
    BAJA = "baja"
    MEDIA = "media"
    ALTA = "alta"


class Regla(StrEnum):
    R1 = "R1"
    R2 = "R2"
    R3 = "R3"
    R4 = "R4"


class ReglaAlerta(StrEnum):
    """Aporte de una sesión a una alerta: 0 = ninguna. R3 no tiene sesión de origen."""

    NINGUNA = "0"
    R1 = "R1"
    R2 = "R2"
    R4 = "R4"


class NivelAlerta(IntEnum):
    UNO = 1
    DOS = 2
    TRES = 3


class EstadoAlerta(StrEnum):
    """Los 8 estados válidos (CLAUDE.md §4). No agregar otros."""

    NUEVA = "Nueva"
    NOTIFICADA = "Notificada"
    EN_REVISION = "En revisión"
    ATENDIDA = "Atendida"
    DESCARTADA = "Descartada"
    SIN_RESPUESTA = "Sin respuesta"
    PENDIENTE_SEGUIMIENTO_HUMANO = "Pendiente de seguimiento humano"
    CERRADA_POR_REVOCACION = "Cerrada por revocación"


class TipoResponsable(StrEnum):
    FAMILIAR = "familiar"
    COORDINACION = "coordinacion"


class TipoAccion(StrEnum):
    LLAME = "llame"
    VISITE = "visite"
    DESCARTE = "descarte"
    NO_PUEDO_ATENDER = "no_puedo_atender"
    INTENTO_CONTACTO = "intento_contacto"
    SOLICITO_APOYO = "solicito_apoyo"


class TipoEventoTecnico(StrEnum):
    SESION_SIN_CONSENTIMIENTO = "sesion_sin_consentimiento"
    SOLICITUD_ACCESO = "solicitud_acceso"

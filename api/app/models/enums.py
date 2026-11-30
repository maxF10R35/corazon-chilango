"""Enumeraciones del modelo (docs/02 §1 y docs/01). Se guardan en la BD por su valor."""

from enum import IntEnum, StrEnum


class EstadoVinculo(StrEnum):
    """Flujo v2 (docs/09 §2): invitado → aceptado (activó su cuenta, sin acceso) → autorizado (la persona
    lo confirmó; solo este recibe datos y entra a la jerarquía)."""

    SOLICITUD_PENDIENTE = "solicitud_pendiente"
    INVITADO = "invitado"
    ACEPTADO = "aceptado"
    AUTORIZADO = "autorizado"
    REVOCADO = "revocado"


class AltaPor(StrEnum):
    PERSONA = "persona"
    FAMILIAR_PRINCIPAL = "familiar_principal"
    CUIDADOR = "cuidador"  # P21: lo agregó el cuidador que registró a la persona (docs/01 §9)


class TipoCuenta(StrEnum):
    """P21 (modo real): un usuario por persona. Administración no tiene fila: su hash va en api/.env (P18)."""

    PERSONA_MAYOR = "persona_mayor"
    FAMILIAR = "familiar"
    COORDINACION = "coordinacion"


class TipoConsentimiento(StrEnum):
    COMPARTIR_FAMILIAR = "compartir_familiar"
    MEDICAMENTOS = "medicamentos"
    UBICACION = "ubicacion"
    ESCALAMIENTO_COORDINACION = "escalamiento_coordinacion"
    AVISO_EN_CRISIS = "aviso_en_crisis"
    DOMICILIO_EMERGENCIA = "domicilio_emergencia"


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


class Subsenal(StrEnum):
    """Apoya reglas; no se muestra sola (docs/01 §8)."""

    PERCEPCION_DE_CARGA = "percepcion_de_carga"


class Regla(StrEnum):
    R1 = "R1"
    R2 = "R2"
    R3 = "R3"
    R4 = "R4"
    R5 = "R5"  # solicitud administrativa: va aparte de las alertas de bienestar


class ReglaAlerta(StrEnum):
    """Aporte de una sesión a una alerta: 0 = ninguna. R3 no tiene sesión de origen."""

    NINGUNA = "0"
    R1 = "R1"
    R2 = "R2"
    R4 = "R4"
    R5 = "R5"


class NivelAlerta(IntEnum):
    UNO = 1
    DOS = 2
    TRES = 3  # R4 alta
    CUATRO = 4  # R4 inminente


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
    AGREGUE_CONTACTO = "agregue_contacto"
    LLAMO_911 = "llamo_911"  # solo Coordinación, en R4 inminente


class EstadoMedicamento(StrEnum):
    """P19 (docs/02 §1): la persona lo agrega (activo) o el familiar principal lo propone y ella confirma."""

    ACTIVO = "activo"
    PROPUESTO = "propuesto"
    RECHAZADO = "rechazado"
    RETIRADO = "retirado"


class TipoEventoTecnico(StrEnum):
    SESION_SIN_CONSENTIMIENTO = "sesion_sin_consentimiento"
    SOLICITUD_ACCESO = "solicitud_acceso"
    HISTORIAL_BORRADO = "historial_borrado"  # P07: solo la fecha, para que R3 cuente desde ahí
    TELEFONO_DE_CONTACTO = "telefono_de_contacto"  # P24 (#74): un contacto cambió de teléfono, sin los números


class CampoFicha(StrEnum):
    """Ficha de conversación: cómo le gusta platicar a la persona (docs/09 §3)."""

    NOMBRE_PREFERIDO = "nombre_preferido"
    TRATO = "trato"
    ESTILO = "estilo"
    DICCIONARIO_PERSONAL = "diccionario_personal"
    TEMAS_QUE_ALEGRAN = "temas_que_alegran"
    TEMAS_SENSIBLES = "temas_sensibles"
    HABITUAL = "habitual"
    PREFERENCIAS = "preferencias"


class OrigenRasgo(StrEnum):
    FORMULARIO = "formulario"
    IA_PRIMERA_SESION = "ia_primera_sesion"
    IA_SEMANAL = "ia_semanal"
    FAMILIAR = "familiar"


class EstadoRasgo(StrEnum):
    PROPUESTO = "propuesto"
    EDITADO = "editado"
    CONFIRMADO = "confirmado"
    RECHAZADO = "rechazado"

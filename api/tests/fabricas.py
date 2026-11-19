"""Objetos de prueba para el dominio (sin base de datos). Datos de Don Luis, P-0007."""

from datetime import datetime, time, timedelta

from app.domain.cadena import Responsable
from app.domain.clock import ZONA_CDMX
from app.domain.config_reglas import cargar_config
from app.domain.contexto import ContextoPersona
from app.models import AccionFamiliar, Alerta, Consentimiento, Persona, Sesion, Vinculo
from app.models.enums import (
    Confianza,
    EstadoAlerta,
    EstadoVinculo,
    Etiqueta,
    NivelAlerta,
    Regla,
    TipoAccion,
    TipoConsentimiento,
    TipoResponsable,
)

INICIO = datetime(2026, 11, 23, 9, 0, tzinfo=ZONA_CDMX)  # lunes, reloj_inicio
CONFIG = cargar_config()

LUIS = "P-0007"
ANA = "F-ANA"
MARCO = "F-MARCO"
ROBERTO = "F-ROBERTO"
COORD = "C-COY01"


def en(horas: float) -> datetime:
    """Hora del reloj simulado `horas` después de INICIO."""
    return INICIO + timedelta(hours=horas)


def el_dia(hace_dias: int, hora: int = 10, minuto: int = 0) -> datetime:
    fecha = (INICIO - timedelta(days=hace_dias)).date()
    return datetime.combine(fecha, time(hora, minuto), tzinfo=ZONA_CDMX)


def sesion(
    hace_dias: int,
    etiqueta: Etiqueta,
    confianza: Confianza = Confianza.MEDIA,
    *,
    hora: int = 10,
    minuto: int = 0,
    persona_id: str = LUIS,
) -> Sesion:
    inicio = el_dia(hace_dias, hora, minuto)
    return Sesion(
        persona_id=persona_id,
        inicio=inicio,
        fin=inicio + timedelta(minutes=5),
        duracion_seg=300,
        consentimiento_aplicado=True,
        etiqueta=etiqueta,
        confianza=confianza,
        version_clasificador="demo-reglas-0.1",
    )


def sesiones_semilla_luis() -> list[Sesion]:
    """Las 4 sesiones de Luis en seed.json: 2 de soledad en las últimas 4."""
    return [
        sesion(6, Etiqueta.TRANQUILIDAD, hora=12),
        sesion(4, Etiqueta.SOLEDAD, hora=18, minuto=30),
        sesion(3, Etiqueta.NOSTALGIA, hora=19, minuto=10),
        sesion(1, Etiqueta.SOLEDAD, Confianza.ALTA, hora=18, minuto=45),
    ]


ULTIMA_PLATICA_LUIS = el_dia(1, 18, 45)


def vinculo(
    familiar_id: str,
    orden: int | None,
    estado: EstadoVinculo = EstadoVinculo.AUTORIZADO,
    persona_id: str = LUIS,
) -> Vinculo:
    return Vinculo(
        persona_id=persona_id,
        familiar_id=familiar_id,
        parentesco="familiar",
        orden=orden,
        estado=estado,
        fecha_estado=INICIO - timedelta(days=30),
    )


def consentimiento(
    tipo: TipoConsentimiento,
    *,
    vigente: bool = True,
    vence_en: datetime | None = INICIO + timedelta(days=300),
    revocado_en: datetime | None = None,
    persona_id: str = LUIS,
) -> Consentimiento:
    return Consentimiento(
        persona_id=persona_id,
        tipo=tipo,
        vigente=vigente,
        otorgado_en=INICIO - timedelta(days=30) if vigente else None,
        vence_en=vence_en if vigente else None,
        revocado_en=revocado_en,
    )


def consentimientos_luis(
    *,
    compartir: bool = True,
    escalamiento: bool = True,
    medicamentos: bool = False,
    aviso_crisis: bool = False,
    domicilio: bool = False,
) -> list[Consentimiento]:
    return [
        consentimiento(TipoConsentimiento.COMPARTIR_FAMILIAR, vigente=compartir),
        consentimiento(TipoConsentimiento.MEDICAMENTOS, vigente=medicamentos),
        consentimiento(TipoConsentimiento.ESCALAMIENTO_COORDINACION, vigente=escalamiento),
        consentimiento(TipoConsentimiento.AVISO_EN_CRISIS, vigente=aviso_crisis),
        consentimiento(TipoConsentimiento.DOMICILIO_EMERGENCIA, vigente=domicilio),
    ]


def vinculos_luis() -> list[Vinculo]:
    return [
        vinculo(ANA, 1),
        vinculo(MARCO, 2),
        vinculo(ROBERTO, None, EstadoVinculo.SOLICITUD_PENDIENTE),
    ]


def contexto_luis(
    *,
    sesiones: list[Sesion] | None = None,
    consentimientos: list[Consentimiento] | None = None,
    vinculos: list[Vinculo] | None = None,
    alertas: list[Alerta] | None = None,
    acciones: list[AccionFamiliar] | None = None,
    pausa_hasta: datetime | None = None,
    compartir: bool = True,
    escalamiento: bool = True,
    medicamentos: bool = False,
    aviso_crisis: bool = False,
    domicilio: bool = False,
    contacto_dificil: Responsable | None = None,
) -> ContextoPersona:
    persona = Persona(
        id=LUIS,
        alias="Don Luis",
        nombre_pila="Luis",
        edad=81,
        alcaldia="Coyoacán",
        telefono="+52 55 0000 0007",
        pausa_hasta=pausa_hasta,
        activa=True,
        contacto_dificil_tipo=contacto_dificil.tipo if contacto_dificil else None,
        contacto_dificil_id=contacto_dificil.id if contacto_dificil else None,
        domicilio_emergencia="Calle Ficticia 123, Coyoacán (dato ficticio)" if domicilio else None,
    )
    if consentimientos is None:
        consentimientos = consentimientos_luis(
            compartir=compartir,
            escalamiento=escalamiento,
            medicamentos=medicamentos,
            aviso_crisis=aviso_crisis,
            domicilio=domicilio,
        )
    return ContextoPersona(
        persona=persona,
        vinculos=vinculos if vinculos is not None else vinculos_luis(),
        consentimientos=consentimientos,
        sesiones=sesiones if sesiones is not None else sesiones_semilla_luis(),
        alertas=alertas if alertas is not None else [],
        acciones=acciones if acciones is not None else [],
        coordinador_id=COORD,
    )


def cadena_luis() -> list[Responsable]:
    return [
        Responsable(TipoResponsable.FAMILIAR, ANA),
        Responsable(TipoResponsable.FAMILIAR, MARCO),
        Responsable(TipoResponsable.COORDINACION, COORD),
    ]


def alerta(
    estado: EstadoAlerta = EstadoAlerta.NOTIFICADA,
    *,
    nivel: NivelAlerta | None = NivelAlerta.DOS,
    regla: Regla = Regla.R2,
    familiar_objetivo_id: str | None = None,
    posicion: int = 0,
    responsable_id: str | None = ANA,
    responsable_tipo: TipoResponsable | None = TipoResponsable.FAMILIAR,
    inicio: datetime = INICIO,
    creada_en: datetime | None = None,
    id: int = 1,
) -> Alerta:
    return Alerta(
        id=id,
        persona_id=LUIS,
        regla=regla,
        nivel=nivel,
        familiar_objetivo_id=familiar_objetivo_id,
        estado=estado,
        responsable_tipo=responsable_tipo,
        responsable_id=responsable_id,
        posicion_cadena=posicion,
        inicio_responsable=inicio,
        creada_en=creada_en or inicio,
    )


def alerta_en(estado: EstadoAlerta, **kwargs) -> Alerta:
    """Alerta coherente con su estado: Sin respuesta la tiene Marco; Pendiente, Coordinación."""
    if estado == EstadoAlerta.SIN_RESPUESTA:
        kwargs.setdefault("posicion", 1)
        kwargs.setdefault("responsable_id", MARCO)
    elif estado == EstadoAlerta.PENDIENTE_SEGUIMIENTO_HUMANO:
        kwargs.setdefault("posicion", 2)
        kwargs.setdefault("responsable_id", COORD)
        kwargs.setdefault("responsable_tipo", TipoResponsable.COORDINACION)
    return alerta(estado, **kwargs)


def no_puedo_atender(actor_id: str, alerta_id: int = 1) -> AccionFamiliar:
    return AccionFamiliar(
        alerta_id=alerta_id, actor_id=actor_id, tipo=TipoAccion.NO_PUEDO_ATENDER, fecha=en(1)
    )

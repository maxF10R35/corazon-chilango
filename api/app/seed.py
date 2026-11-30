"""Carga de data/seed/seed.json (docs/07, fase 2).

Las fechas de la semilla son relativas ("hace_dias", "hora", "otorgado_hace_dias", "vence_en_dias")
y se resuelven contra el reloj simulado. Las claves que empiezan con "_" son comentarios.
"""

from datetime import datetime, time, timedelta
from typing import Any

from sqlmodel import Session, SQLModel

from . import models  # noqa: F401  (registra todas las tablas)
from .archivos_semilla import leer_json_semilla, sin_claves_privadas
from .domain import clock
from .models import (
    Consentimiento,
    Coordinador,
    EventoTecnico,
    Familiar,
    Medicamento,
    Persona,
    RasgoFicha,
    Sesion,
    Vinculo,
)
from .models.sistema import TABLAS_DEL_SISTEMA
from .models.enums import (
    AltaPor,
    CampoFicha,
    Confianza,
    EstadoRasgo,
    EstadoVinculo,
    Etiqueta,
    OrigenRasgo,
    ReglaAlerta,
    Subsenal,
    TipoConsentimiento,
    TipoEventoTecnico,
    TipoResponsable,
)


def _hora(texto: str) -> time:
    horas, minutos = (int(parte) for parte in texto.split(":"))
    return time(horas, minutos)


def _hace(ahora: datetime, dias: int, hora: str | None = None) -> datetime:
    fecha = ahora - timedelta(days=dias)
    if hora is not None:
        fecha = datetime.combine(fecha.date(), _hora(hora), tzinfo=clock.ZONA_CDMX)
    return fecha


def _en_dias(ahora: datetime, dias: int | None) -> datetime | None:
    return None if dias is None else ahora + timedelta(days=dias)


def _registros(semilla: dict[str, Any], clave: str) -> list[dict[str, Any]]:
    return [sin_claves_privadas(registro) for registro in semilla.get(clave, [])]


def _etiqueta(valor: str | None) -> Etiqueta | None:
    return None if valor is None else Etiqueta(valor)


def _persona(r: dict[str, Any]) -> Persona:
    tipo = r.get("contacto_dificil_tipo")
    return Persona(**{**r, "contacto_dificil_tipo": TipoResponsable(tipo) if tipo else None})


def cargar_semilla(session: Session) -> dict[str, int]:
    """Borra todo, recrea las tablas y carga la semilla. Devuelve los conteos por entidad."""
    semilla = leer_json_semilla("seed.json")
    version = leer_json_semilla("config_reglas.json")["version_clasificador"]
    ahora = clock.ahora()

    session.rollback()
    motor = session.get_bind()
    # Los interruptores y las cifras de uso (P18) no son datos de la demo: el reinicio no los toca.
    de_la_demo = [t for t in SQLModel.metadata.sorted_tables if t.name not in TABLAS_DEL_SISTEMA]
    SQLModel.metadata.drop_all(motor, tables=de_la_demo)
    SQLModel.metadata.create_all(motor)

    personas = [_persona(r) for r in _registros(semilla, "personas")]
    familiares = [Familiar(**r) for r in _registros(semilla, "familiares")]
    coordinadores = [Coordinador(**r) for r in _registros(semilla, "coordinacion")]

    vinculos: list[Vinculo] = []
    eventos: list[EventoTecnico] = []
    for r in _registros(semilla, "vinculos"):
        fecha_estado = _hace(ahora, r["hace_dias"])
        vinculo = Vinculo(
            persona_id=r["persona_id"],
            familiar_id=r["familiar_id"],
            parentesco=r["parentesco"],
            orden=r["orden"],
            estado=EstadoVinculo(r["estado"]),
            alta_por=AltaPor(r.get("alta_por", AltaPor.PERSONA)),
            fecha_estado=fecha_estado,
            apodos=list(r.get("apodos", [])),  # P24: los apodos son de cada vínculo
        )
        vinculos.append(vinculo)
        if vinculo.estado is EstadoVinculo.SOLICITUD_PENDIENTE:
            # docs/03, caso 1: la solicitud de acceso queda registrada como evento técnico.
            eventos.append(
                EventoTecnico(
                    persona_id=vinculo.persona_id,
                    fecha=fecha_estado,
                    tipo=TipoEventoTecnico.SOLICITUD_ACCESO,
                    motivo=f"{vinculo.familiar_id} pidió acceso",
                )
            )

    consentimientos = [
        Consentimiento(
            persona_id=r["persona_id"],
            tipo=TipoConsentimiento(r["tipo"]),
            vigente=r["vigente"],
            otorgado_en=None
            if r["otorgado_hace_dias"] is None
            else _hace(ahora, r["otorgado_hace_dias"]),
            vence_en=_en_dias(ahora, r["vence_en_dias"]),
        )
        for r in _registros(semilla, "consentimientos")
    ]

    medicamentos = [
        Medicamento(
            persona_id=r["persona_id"], nombre=r["nombre"], hora=_hora(r["hora"]), activo=r["activo"]
        )
        for r in _registros(semilla, "medicamentos")
    ]

    sesiones = []
    for r in _registros(semilla, "sesiones"):
        inicio = _hace(ahora, r["hace_dias"], r["hora"])
        sesiones.append(
            Sesion(
                persona_id=r["persona_id"],
                inicio=inicio,
                fin=inicio + timedelta(seconds=r["duracion_seg"]),
                duracion_seg=r["duracion_seg"],
                consentimiento_aplicado=True,
                etiqueta=Etiqueta(r["etiqueta"]),
                confianza=Confianza(r["confianza"]),
                # Solo valores cerrados de la enumeración: nunca texto libre.
                subsenales=[Subsenal(s).value for s in r.get("subsenales", [])],
                senal_apertura=_etiqueta(r.get("senal_apertura")),
                senal_cierre=_etiqueta(r.get("senal_cierre")),
                hubo_malestar_fisico=r.get("hubo_malestar_fisico", False),
                version_clasificador=version,
                regla_alerta=ReglaAlerta.NINGUNA,
            )
        )

    rasgos = [
        RasgoFicha(
            persona_id=r["persona_id"],
            campo=CampoFicha(r["campo"]),
            valor=r["valor"],
            origen=OrigenRasgo(r["origen"]),
            estado=EstadoRasgo(r["estado"]),
            confirmado_en=ahora if r["estado"] == EstadoRasgo.CONFIRMADO else None,
        )
        for r in _registros(semilla, "rasgos_ficha")
    ]

    # Primero las tablas referenciadas por llaves foráneas.
    session.add_all(personas + familiares + coordinadores)
    session.flush()
    session.add_all(vinculos + consentimientos + medicamentos + sesiones + eventos + rasgos)
    session.commit()

    return {
        "personas": len(personas),
        "familiares": len(familiares),
        "vinculos": len(vinculos),
        "consentimientos": len(consentimientos),
        "coordinadores": len(coordinadores),
        "medicamentos": len(medicamentos),
        "sesiones": len(sesiones),
        "eventos_tecnicos": len(eventos),
        "rasgos_ficha": len(rasgos),
    }


def usuarios_demo() -> list[dict[str, Any]]:
    return _registros(leer_json_semilla("seed.json"), "usuarios_demo")

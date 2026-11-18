import re
from datetime import datetime

from sqlalchemy import String, inspect
from sqlmodel import col, select

from app.domain import clock
from app.domain.clock import ZONA_CDMX
from app.domain.consentimientos import vigente_por_tipo
from app.models import (
    Alerta,
    Consentimiento,
    Coordinador,
    EventoTecnico,
    Familiar,
    Medicamento,
    Persona,
    Sesion,
    Vinculo,
)
from app.models.enums import (
    Confianza,
    EstadoVinculo,
    Etiqueta,
    ReglaAlerta,
    TipoConsentimiento,
    TipoEventoTecnico,
)
from app.seed import cargar_semilla

CONTEOS_ESPERADOS = {
    "personas": 3,
    "familiares": 6,
    "vinculos": 6,
    "consentimientos": 9,
    "coordinadores": 1,
    "medicamentos": 2,
    "sesiones": 9,
    "eventos_tecnicos": 1,
}


def contar(session, modelo) -> int:
    return len(session.exec(select(modelo)).all())


def consentimientos_de(session, persona_id):
    return session.exec(
        select(Consentimiento).where(Consentimiento.persona_id == persona_id)
    ).all()


def test_conteos_por_entidad(session):
    assert cargar_semilla(session) == CONTEOS_ESPERADOS
    assert contar(session, Persona) == 3
    assert contar(session, Familiar) == 6
    assert contar(session, Vinculo) == 6
    assert contar(session, Consentimiento) == 9
    assert contar(session, Coordinador) == 1
    assert contar(session, Medicamento) == 2
    assert contar(session, Sesion) == 9
    assert contar(session, EventoTecnico) == 1
    assert contar(session, Alerta) == 0


def test_rosa_no_tiene_consentimiento_vigente(session):
    cargar_semilla(session)
    rosa = consentimientos_de(session, "P-0021")
    assert not vigente_por_tipo(rosa, TipoConsentimiento.COMPARTIR_FAMILIAR, clock.ahora())


def test_carmen_y_luis_si_tienen_consentimiento_vigente(session):
    cargar_semilla(session)
    for persona_id in ("P-0012", "P-0007"):
        filas = consentimientos_de(session, persona_id)
        assert vigente_por_tipo(filas, TipoConsentimiento.COMPARTIR_FAMILIAR, clock.ahora())


def test_roberto_tiene_solicitud_pendiente_sin_orden_y_con_evento_tecnico(session):
    cargar_semilla(session)
    vinculo = session.get(Vinculo, ("P-0007", "F-ROBERTO"))
    assert vinculo.estado == EstadoVinculo.SOLICITUD_PENDIENTE
    assert vinculo.orden is None
    evento = session.exec(select(EventoTecnico)).one()
    assert evento.persona_id == "P-0007"
    assert evento.tipo == TipoEventoTecnico.SOLICITUD_ACCESO


def test_jerarquia_de_luis_ana_y_luego_marco(session):
    cargar_semilla(session)
    aceptados = session.exec(
        select(Vinculo)
        .where(Vinculo.persona_id == "P-0007", Vinculo.estado == EstadoVinculo.ACEPTADO)
        .order_by(col(Vinculo.orden))
    ).all()
    assert [(v.familiar_id, v.orden) for v in aceptados] == [("F-ANA", 1), ("F-MARCO", 2)]


def test_luis_tiene_2_sesiones_de_soledad_en_sus_ultimas_4(session):
    cargar_semilla(session)
    ultimas = session.exec(
        select(Sesion)
        .where(Sesion.persona_id == "P-0007")
        .order_by(col(Sesion.inicio).desc())
        .limit(4)
    ).all()
    assert len(ultimas) == 4
    assert sum(s.etiqueta == Etiqueta.SOLEDAD for s in ultimas) == 2


def test_fechas_relativas_se_resuelven_contra_el_reloj(session):
    cargar_semilla(session)
    # Carmen, "hace_dias": 6, "hora": "10:15" con reloj en lunes 23/11/2026 09:00.
    primera = session.exec(
        select(Sesion).where(Sesion.persona_id == "P-0012").order_by(col(Sesion.inicio))
    ).first()
    assert primera.inicio == datetime(2026, 11, 17, 10, 15, tzinfo=ZONA_CDMX)
    assert (primera.fin - primera.inicio).total_seconds() == primera.duracion_seg == 420


def test_sesion_de_confianza_baja_guarda_su_etiqueta(session):
    cargar_semilla(session)
    baja = session.exec(select(Sesion).where(Sesion.confianza == Confianza.BAJA)).one()
    assert baja.etiqueta == Etiqueta.TRISTEZA


def test_sesiones_semilla_marcadas_como_experimentales_y_sin_alerta(session):
    cargar_semilla(session)
    for s in session.exec(select(Sesion)).all():
        assert s.experimental and s.consentimiento_aplicado and not s.corregida_por_persona
        assert s.regla_alerta == ReglaAlerta.NINGUNA and s.alerta_id is None
        assert s.version_clasificador == "demo-reglas-0.1"


def test_telefonos_son_ficticios(session):
    cargar_semilla(session)
    patron = re.compile(r"^\+52 55 0000 0\d{3}$")
    telefonos = [p.telefono for p in session.exec(select(Persona)).all()]
    telefonos += [f.telefono for f in session.exec(select(Familiar)).all()]
    assert telefonos and all(patron.match(t) for t in telefonos)


def test_la_tabla_sesion_no_tiene_columnas_de_texto_libre(motor):
    """CLAUDE.md §3, regla 1: la sesión nunca guarda texto de la conversación."""
    columnas = {c["name"]: c["type"] for c in inspect(motor).get_columns("sesion")}
    assert set(columnas) == {
        "id",
        "persona_id",
        "inicio",
        "fin",
        "duracion_seg",
        "consentimiento_aplicado",
        "etiqueta",
        "confianza",
        "version_clasificador",
        "experimental",
        "corregida_por_persona",
        "regla_alerta",
        "alerta_id",
    }
    de_texto = {nombre for nombre, tipo in columnas.items() if isinstance(tipo, String)}
    # Solo identificadores y valores cerrados (enum o versión), nunca texto libre.
    assert de_texto <= {"persona_id", "etiqueta", "confianza", "version_clasificador", "regla_alerta"}


def test_cargar_dos_veces_no_duplica(session):
    cargar_semilla(session)
    assert cargar_semilla(session) == CONTEOS_ESPERADOS
    assert contar(session, Sesion) == 9

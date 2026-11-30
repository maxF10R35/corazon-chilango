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
    RasgoFicha,
    Sesion,
    Vinculo,
)
from app.models.enums import (
    Confianza,
    EstadoRasgo,
    EstadoVinculo,
    Etiqueta,
    ReglaAlerta,
    Subsenal,
    TipoConsentimiento,
    TipoEventoTecnico,
    TipoResponsable,
)
from app.seed import cargar_semilla

CONTEOS_ESPERADOS = {
    "personas": 5,
    "familiares": 8,
    "vinculos": 8,
    "consentimientos": 19,
    "coordinadores": 1,
    "medicamentos": 3,
    "sesiones": 26,
    "eventos_tecnicos": 1,
    "rasgos_ficha": 7,
}


def contar(session, modelo) -> int:
    return len(session.exec(select(modelo)).all())


def consentimientos_de(session, persona_id):
    return session.exec(
        select(Consentimiento).where(Consentimiento.persona_id == persona_id)
    ).all()


def test_conteos_por_entidad(session):
    assert cargar_semilla(session) == CONTEOS_ESPERADOS
    assert contar(session, Persona) == 5
    assert contar(session, Familiar) == 8
    assert contar(session, Vinculo) == 8
    assert contar(session, Consentimiento) == 19
    assert contar(session, Coordinador) == 1
    assert contar(session, Medicamento) == 3
    assert contar(session, Sesion) == 26
    assert contar(session, EventoTecnico) == 1
    assert contar(session, RasgoFicha) == 7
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
        .where(Vinculo.persona_id == "P-0007", Vinculo.estado == EstadoVinculo.AUTORIZADO)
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
    # Carmen, "hace_dias": 6, "hora": "10:15" con reloj en lunes 23/11/2026 09:00: su primera de la semana.
    inicio_semana = datetime(2026, 11, 17, tzinfo=ZONA_CDMX)
    primera = session.exec(
        select(Sesion)
        .where(Sesion.persona_id == "P-0012", Sesion.inicio >= inicio_semana)
        .order_by(col(Sesion.inicio))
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
        assert s.version_clasificador == "demo-reglas-0.2"


def test_telefonos_son_ficticios(session):
    cargar_semilla(session)
    patron = re.compile(r"^55000000?\d{2,3}$")  # P22: 10 dígitos, sin +52 (5500000xxx)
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
        "subsenales",
        "senal_apertura",
        "senal_cierre",
        "hubo_malestar_fisico",
        "version_clasificador",
        "experimental",
        "corregida_por_persona",
        "regla_alerta",
        "alerta_id",
    }
    de_texto = {nombre for nombre, tipo in columnas.items() if isinstance(tipo, String)}
    # Solo identificadores y valores cerrados (enum o versión), nunca texto libre.
    assert de_texto <= {
        "persona_id",
        "etiqueta",
        "confianza",
        "senal_apertura",
        "senal_cierre",
        "version_clasificador",
        "regla_alerta",
    }


def test_cargar_dos_veces_no_duplica(session):
    cargar_semilla(session)
    assert cargar_semilla(session) == CONTEOS_ESPERADOS
    assert contar(session, Sesion) == 26


# --- Semilla v2 (Don Frank, contactos, crisis y ficha) --------------------------------------------


def test_frank_tiene_a_tono_como_contacto_para_momentos_dificiles_y_en_su_jerarquia(session):
    cargar_semilla(session)
    frank = session.get(Persona, "P-0031")
    assert (frank.contacto_dificil_tipo, frank.contacto_dificil_id) == (TipoResponsable.FAMILIAR, "F-TONO")
    tono = session.get(Vinculo, ("P-0031", "F-TONO"))
    assert (tono.estado, tono.orden) == (EstadoVinculo.AUTORIZADO, 2)


def test_el_domicilio_de_emergencia_solo_existe_con_su_consentimiento(session):
    cargar_semilla(session)
    for persona in session.exec(select(Persona)).all():
        permitido = vigente_por_tipo(
            consentimientos_de(session, persona.id), TipoConsentimiento.DOMICILIO_EMERGENCIA, clock.ahora()
        )
        assert (persona.domicilio_emergencia is not None) == permitido, persona.id


def test_aviso_en_crisis_vigente_para_carmen_luis_y_frank_pero_no_para_rosa(session):
    cargar_semilla(session)
    vigentes = {
        p.id: vigente_por_tipo(consentimientos_de(session, p.id), TipoConsentimiento.AVISO_EN_CRISIS, clock.ahora())
        for p in session.exec(select(Persona)).all()
    }
    assert vigentes == {"P-0012": True, "P-0007": True, "P-0021": False, "P-0031": True, "P-0044": False}


def test_familiares_con_correo_ficticio_y_apodos(session):
    cargar_semilla(session)
    familiares = session.exec(select(Familiar)).all()
    assert all(f.correo.endswith("@ejemplo.com") for f in familiares)
    assert "Chava" in session.get(Vinculo, ("P-0031", "F-SALVADOR")).apodos  # P24: los apodos son del vínculo


def test_la_ficha_de_frank_tiene_rasgos_confirmados_y_propuestos(session):
    cargar_semilla(session)
    rasgos = session.exec(select(RasgoFicha).where(RasgoFicha.persona_id == "P-0031")).all()
    confirmados = [r for r in rasgos if r.estado == EstadoRasgo.CONFIRMADO]
    assert len(confirmados) == 3 and all(r.confirmado_en is not None for r in confirmados)
    assert sum(r.estado == EstadoRasgo.PROPUESTO for r in rasgos) == 4


def test_las_subsenales_solo_tienen_valores_cerrados(session):
    cargar_semilla(session)
    sesiones = session.exec(select(Sesion)).all()
    validas = {s.value for s in Subsenal}
    assert all(set(s.subsenales) <= validas for s in sesiones)
    frank = [s for s in sesiones if s.persona_id == "P-0031"]
    assert sum(Subsenal.PERCEPCION_DE_CARGA.value in s.subsenales for s in frank) == 2
    assert all(s.hubo_malestar_fisico for s in frank)


def test_doña_chelo_esta_en_su_primer_uso_sin_permisos_familiares_ni_platicas(session):
    cargar_semilla(session)
    chelo = session.get(Persona, "P-0044")
    assert (chelo.contacto_dificil_tipo, chelo.domicilio_emergencia) == (None, None)
    for modelo in (Consentimiento, Vinculo, Sesion, Medicamento, RasgoFicha):
        assert session.exec(select(modelo).where(modelo.persona_id == "P-0044")).all() == [], modelo.__name__


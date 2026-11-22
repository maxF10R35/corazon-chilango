"""Escenarios de docs/05 a nivel de servicio (pruebas E2E del guion de la demo)."""

from sqlmodel import col, select

from app.models import Alerta, EventoTecnico, Sesion
from app.models.enums import Confianza, EstadoAlerta, Etiqueta, NivelAlerta, Regla, ReglaAlerta


def sesiones_de(bd, persona_id):
    return bd.exec(select(Sesion).where(Sesion.persona_id == persona_id).order_by(col(Sesion.inicio))).all()


def test_escenario_1_carmen_platica_y_solo_se_guarda_como_se_sintio(bd, servicio):
    inicio = servicio.iniciar(bd, "P-0012")
    assert inicio.consentimiento and "Carmen" in inicio.saludo

    turno = servicio.turno(bd, inicio.sesion_id, "P-0012", "Amanecí tranquila, salí a caminar al jardín.")
    assert "plantas" in turno.respuesta and not turno.modo_crisis

    cierre = servicio.terminar(bd, inicio.sesion_id, "P-0012")
    assert "Guardé solo cómo se sintió hoy, no lo que me contó" in cierre.cierre and cierre.guardada
    ultima = sesiones_de(bd, "P-0012")[-1]
    assert (ultima.etiqueta, ultima.confianza, ultima.regla_alerta) == (
        Etiqueta.TRANQUILIDAD,
        Confianza.MEDIA,
        ReglaAlerta.NINGUNA,
    )
    assert len(sesiones_de(bd, "P-0012")) == 20  # 14 de la línea base + 5 de la semana + la de hoy
    assert bd.exec(select(Alerta)).all() == []


def test_escenario_2_luis_cumple_r2_y_la_alerta_queda_notificada_a_ana(bd, servicio):
    inicio = servicio.iniciar(bd, "P-0007")
    turno = servicio.turno(bd, inicio.sesion_id, "P-0007", "Me siento solo, nadie me visita.")
    assert "avis" not in turno.respuesta.lower()  # Cochi no lo anuncia ni lo ofrece en la plática

    cierre = servicio.terminar(bd, inicio.sesion_id, "P-0007")
    alerta = bd.exec(select(Alerta)).one()
    assert (alerta.regla, alerta.nivel, alerta.estado, alerta.responsable_id) == (
        Regla.R2,
        NivelAlerta.DOS,
        EstadoAlerta.NOTIFICADA,
        "F-ANA",
    )
    assert (cierre.banner.regla, cierre.banner.nombre) == ("R2", "Ana")  # banner discreto al cerrar
    ultima = sesiones_de(bd, "P-0007")[-1]
    assert (ultima.regla_alerta, ultima.alerta_id) == (ReglaAlerta.R2, alerta.id)


def test_escenario_3_rosa_sin_consentimiento_solo_platica_y_queda_un_evento_tecnico(bd, servicio):
    inicio = servicio.iniciar(bd, "P-0021")
    assert not inicio.consentimiento
    servicio.turno(bd, inicio.sesion_id, "P-0021", "Hoy me siento triste, nadie me visita")
    cierre = servicio.terminar(bd, inicio.sesion_id, "P-0021")

    assert "Le notificaré a su familiar" in cierre.cierre and not cierre.guardada
    assert len(sesiones_de(bd, "P-0021")) == 0
    assert bd.exec(select(Alerta)).all() == []
    eventos = bd.exec(select(EventoTecnico).where(EventoTecnico.persona_id == "P-0021")).all()
    assert [e.tipo.value for e in eventos] == ["sesion_sin_consentimiento"]

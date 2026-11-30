"""P24 paso D · Indicadores de Coordinación (pieza 4 del docente, decisión #75). Se calculan desde TPS sin guardar."""

from datetime import timedelta

from sqlmodel import Session

from app.domain import clock
from app.domain.indicadores import MINIMO, indicadores
from app.models import Alerta
from app.models.enums import EstadoAlerta as E
from app.models.enums import NivelAlerta as N
from app.models.enums import Regla, TipoResponsable
from tests import api_demo as h
from tests.fabricas import CONFIG, INICIO, alerta

AHORA = INICIO + timedelta(days=30)


def cerrada(i, estado=E.ATENDIDA, nivel=N.DOS, creada_hace_dias=3, horas_para_cerrar=2.0, regla=Regla.R2):
    a = alerta(estado, nivel=nivel, regla=regla, id=i, inicio=AHORA - timedelta(days=creada_hace_dias))
    a.cerrada_en = a.creada_en + timedelta(hours=horas_para_cerrar)
    return a


def test_con_menos_de_cinco_alertas_no_da_la_cifra():
    datos = indicadores([cerrada(i) for i in range(MINIMO - 1)], set(), AHORA, CONFIG)
    assert datos["atendidas_en_plazo"]["total"] is None
    assert datos["tiempo_medio_cierre_min"]["total"] is None
    assert datos["llegan_a_coordinacion"]["total"] is None
    assert datos["minimo"] == MINIMO


def test_atendidas_en_plazo_cuenta_las_atendidas_antes_de_vencer_entre_las_cerradas():
    # Nivel 2: 6 h. Tres atendidas en 2 h, una atendida en 8 h (tarde) y una descartada.
    alertas = [cerrada(1), cerrada(2), cerrada(3), cerrada(4, horas_para_cerrar=8), cerrada(5, estado=E.DESCARTADA)]
    datos = indicadores(alertas, set(), AHORA, CONFIG)
    assert datos["atendidas_en_plazo"]["total"] == 0.6
    assert datos["atendidas_en_plazo"]["por_nivel"]["2"] == 0.6
    assert datos["atendidas_en_plazo"]["por_nivel"]["1"] is None  # sin alertas de ese nivel


def test_tiempo_medio_de_cierre_en_minutos():
    alertas = [cerrada(i, horas_para_cerrar=h) for i, h in enumerate([1, 2, 3, 4, 5], start=1)]
    assert indicadores(alertas, set(), AHORA, CONFIG)["tiempo_medio_cierre_min"]["total"] == 180


def test_llegan_a_coordinacion_entre_las_creadas():
    abiertas = [alerta(E.NOTIFICADA, id=i, inicio=AHORA - timedelta(days=2)) for i in range(1, 6)]
    datos = indicadores(abiertas, {1, 2}, AHORA, CONFIG)
    assert datos["llegan_a_coordinacion"]["total"] == 0.4


def test_solo_cuentan_las_de_los_ultimos_28_dias_y_nunca_las_r5():
    viejas = [cerrada(i, creada_hace_dias=40) for i in range(1, 6)]
    r5 = [cerrada(i, regla=Regla.R5, nivel=None) for i in range(6, 11)]
    datos = indicadores(viejas + r5, set(), AHORA, CONFIG)
    assert datos["atendidas_en_plazo"]["total"] is None
    assert datos["llegan_a_coordinacion"]["total"] is None


def test_las_cerradas_por_revocacion_no_cuentan_como_atendidas_pero_si_como_creadas():
    revocadas = [cerrada(i, estado=E.CERRADA_POR_REVOCACION) for i in range(1, 6)]
    datos = indicadores(revocadas, set(), AHORA, CONFIG)
    assert datos["atendidas_en_plazo"]["total"] is None  # no las cerró una persona
    assert datos["llegan_a_coordinacion"]["total"] == 0.0


def test_por_semana_las_cuatro_semanas_de_la_mas_reciente_a_la_mas_vieja():
    esta_semana = [cerrada(i, creada_hace_dias=2) for i in range(1, 6)]
    datos = indicadores(esta_semana, set(), AHORA, CONFIG)
    semanas = datos["atendidas_en_plazo"]["por_semana"]
    assert len(semanas) == 4
    assert semanas[0] == 1.0 and semanas[1:] == [None, None, None]


# --- Por la API: GET /coordinacion/indicadores -------------------------------------------------------------------


def _tarde(motor, persona_id, familiar_id, n=5):
    """n alertas de nivel 2 atendidas a las 8 h (fuera de su plazo de 6 h), hace 2 días."""
    ahora = clock.ahora()
    with Session(motor) as db:
        for _ in range(n):
            creada = ahora - timedelta(days=2)
            db.add(Alerta(
                persona_id=persona_id, regla=Regla.R2, nivel=N.DOS, estado=E.ATENDIDA, posicion_cadena=0,
                responsable_tipo=TipoResponsable.FAMILIAR, responsable_id=familiar_id, inicio_responsable=creada,
                creada_en=creada, cerrada_en=creada + timedelta(hours=8), cerrada_por=familiar_id, motivo_cierre="llame",
            ))
        db.commit()


def test_coordinacion_ve_sus_indicadores_sin_nombres_y_un_familiar_no(cliente):
    r = cliente.get("/coordinacion/indicadores", headers=h.COORD)
    assert r.status_code == 200
    assert set(r.json()) == {"dias", "minimo", "atendidas_en_plazo", "tiempo_medio_cierre_min", "llegan_a_coordinacion"}
    for prohibido in ("P-0", "F-", "Carmen", "Luis"):
        assert prohibido not in r.text
    assert cliente.get("/coordinacion/indicadores", headers=h.ANA).status_code == 403
    assert cliente.get("/coordinacion/indicadores", headers=h.LUIS).status_code == 403


def test_solo_cuentan_las_personas_con_permiso_de_aviso_a_coordinacion(cliente, motor):
    antes = cliente.get("/coordinacion/indicadores", headers=h.COORD).json()["atendidas_en_plazo"]["total"]
    _tarde(motor, "P-0021", "F-ELENA")  # Rosa: sin permiso de aviso a Coordinación
    assert cliente.get("/coordinacion/indicadores", headers=h.COORD).json()["atendidas_en_plazo"]["total"] == antes
    _tarde(motor, "P-0007", "F-ANA")  # Luis: con permiso
    despues = cliente.get("/coordinacion/indicadores", headers=h.COORD).json()["atendidas_en_plazo"]["total"]
    assert despues is not None and despues != antes

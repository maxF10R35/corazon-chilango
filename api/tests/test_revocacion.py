"""Revocación de compartir_familiar (docs/01 §7): cierra R1, R2, R3 y R5, pero no una R4 abierta."""

import pytest

from app.domain.revocacion import revocar_compartir
from app.models.enums import EstadoAlerta as E
from app.models.enums import NivelAlerta as N
from app.models.enums import Regla
from app.models.enums import TipoConsentimiento as T
from tests.fabricas import LUIS, alerta, contexto_luis, en


@pytest.mark.parametrize("regla", [Regla.R1, Regla.R2, Regla.R3])
def test_revocar_cierra_la_alerta_de_bienestar_abierta(regla):
    abierta = alerta(E.NOTIFICADA, regla=regla)
    ctx = contexto_luis(alertas=[abierta])
    resultado = revocar_compartir(ctx, LUIS, en(2))
    assert abierta.estado == E.CERRADA_POR_REVOCACION and abierta.cerrada_por == LUIS
    assert [(e.de_estado, e.a_estado) for e in resultado.eventos] == [
        (E.NOTIFICADA, E.CERRADA_POR_REVOCACION)
    ]


def test_revocar_cierra_la_r5_pero_no_una_r4_abierta():
    r4 = alerta(E.SIN_RESPUESTA, regla=Regla.R4, nivel=N.TRES)
    r5 = alerta(E.NOTIFICADA, regla=Regla.R5, nivel=None, id=2)
    ctx = contexto_luis(alertas=[r4, r5])
    revocar_compartir(ctx, LUIS, en(2))
    assert r5.estado == E.CERRADA_POR_REVOCACION
    assert r4.estado == E.SIN_RESPUESTA


def test_revocar_agrega_una_fila_nueva_y_deja_de_estar_vigente():
    ctx = contexto_luis()
    resultado = revocar_compartir(ctx, LUIS, en(2))
    fila = resultado.consentimiento
    assert (fila.tipo, fila.revocado_en) == (T.COMPARTIR_FAMILIAR, en(2))
    assert fila in ctx.consentimientos and len(ctx.consentimientos) == 6
    assert not ctx.compartir_vigente(en(2))


def test_revocar_no_toca_las_alertas_ya_cerradas():
    cerrada = alerta(E.ATENDIDA)
    ctx = contexto_luis(alertas=[cerrada])
    assert revocar_compartir(ctx, LUIS, en(2)).eventos == []
    assert cerrada.estado == E.ATENDIDA

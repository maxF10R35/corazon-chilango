"""Jerarquía de contactos (docs/01 §4)."""

from app.domain.cadena import Responsable
from app.models.enums import EstadoVinculo, TipoResponsable
from tests.fabricas import ANA, COORD, INICIO, MARCO, ROBERTO, cadena_luis, contexto_luis, vinculo


def test_la_cadena_de_luis_es_ana_marco_y_coordinacion():
    assert contexto_luis().cadena(INICIO) == cadena_luis()


def test_sin_consentimiento_de_escalamiento_la_cadena_termina_en_los_familiares():
    assert contexto_luis(escalamiento=False).cadena(INICIO) == cadena_luis()[:2]


def test_la_cadena_sigue_el_orden_aunque_los_vinculos_lleguen_desordenados():
    ctx = contexto_luis(vinculos=[vinculo(MARCO, 2), vinculo(ROBERTO, 3), vinculo(ANA, 1)])
    assert [r.id for r in ctx.cadena(INICIO)] == [ANA, MARCO, ROBERTO, COORD]


def test_solicitudes_pendientes_y_vinculos_revocados_no_entran_a_la_cadena():
    ctx = contexto_luis(
        vinculos=[
            vinculo(ANA, 1),
            vinculo(MARCO, 2, EstadoVinculo.REVOCADO),
            vinculo(ROBERTO, None, EstadoVinculo.SOLICITUD_PENDIENTE),
        ]
    )
    assert ctx.cadena(INICIO) == [
        Responsable(TipoResponsable.FAMILIAR, ANA),
        Responsable(TipoResponsable.COORDINACION, COORD),
    ]


def test_un_contacto_que_activo_su_cuenta_no_entra_hasta_que_la_persona_lo_autoriza():
    ctx = contexto_luis(vinculos=[vinculo(ANA, 1), vinculo(MARCO, 2, EstadoVinculo.ACEPTADO)])
    assert [r.id for r in ctx.cadena(INICIO)] == [ANA, COORD]

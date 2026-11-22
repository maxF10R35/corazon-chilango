"""CRM puro (P05 paso B): vínculos, consentimientos y medicamentos."""

from datetime import time, timedelta

import pytest

from app.domain.consentimientos import (
    configuracion_pendiente,
    declinar,
    otorgar,
    revocar,
    ultimo_por_tipo,
    vigente_por_tipo,
)
from app.domain.medicamentos import proximo_recordatorio, tomas_de_hoy
from app.domain.vinculos import CambioInvalido, Decision, decidir
from app.models import Medicamento, TomaMedicamento
from app.models.enums import EstadoVinculo as EV
from app.models.enums import TipoConsentimiento as T
from tests.fabricas import ANA, INICIO, MARCO, ROBERTO, consentimientos_luis, en, vinculo, vinculos_luis

# --- Vínculos -------------------------------------------------------------------------------------


def test_aprobar_una_solicitud_la_autoriza_al_final_de_la_jerarquia():
    vinculos = vinculos_luis()
    roberto = next(v for v in vinculos if v.familiar_id == ROBERTO)
    decidir(roberto, Decision.APROBAR, vinculos, en(1))
    assert (roberto.estado, roberto.orden, roberto.fecha_estado) == (EV.AUTORIZADO, 3, en(1))


def test_rechazar_una_solicitud_la_deja_revocada_sin_orden():
    vinculos = vinculos_luis()
    roberto = next(v for v in vinculos if v.familiar_id == ROBERTO)
    decidir(roberto, Decision.RECHAZAR, vinculos, en(1))
    assert (roberto.estado, roberto.orden) == (EV.REVOCADO, None)


def test_autorizar_un_contacto_que_ya_activo_su_cuenta_registra_la_confirmacion():
    fer = vinculo("F-FER", None, EV.ACEPTADO)
    vinculos = [*vinculos_luis(), fer]
    decidir(fer, Decision.AUTORIZAR, vinculos, en(2), verbal=True)
    assert (fer.estado, fer.orden, fer.confirmacion_verbal_en) == (EV.AUTORIZADO, 3, en(2))


def test_revocar_a_un_familiar_lo_saca_de_la_jerarquia():
    vinculos = vinculos_luis()
    marco = next(v for v in vinculos if v.familiar_id == MARCO)
    decidir(marco, Decision.REVOCAR, vinculos, en(1))
    assert (marco.estado, marco.orden) == (EV.REVOCADO, None)


@pytest.mark.parametrize(
    "estado, decision",
    [
        (EV.AUTORIZADO, Decision.APROBAR),
        (EV.SOLICITUD_PENDIENTE, Decision.AUTORIZAR),
        (EV.INVITADO, Decision.AUTORIZAR),  # todavía no activa su cuenta
        (EV.REVOCADO, Decision.REVOCAR),
    ],
)
def test_decisiones_que_no_aplican_al_estado_del_vinculo(estado, decision):
    v = vinculo(ANA, 1 if estado == EV.AUTORIZADO else None, estado)
    with pytest.raises(CambioInvalido):
        decidir(v, decision, [v], en(1))


# --- Consentimientos -----------------------------------------------------------------------------------


def test_otorgar_agrega_una_fila_nueva_vigente_por_un_ano():
    filas = consentimientos_luis(medicamentos=False)
    nueva = otorgar(filas, "P-0007", T.MEDICAMENTOS, en(1), vigencia_dias=365)
    assert nueva in filas and nueva.vence_en == en(1) + timedelta(days=365)
    assert vigente_por_tipo(filas, T.MEDICAMENTOS, en(1))


def test_revocar_agrega_una_fila_nueva_y_conserva_el_historial():
    filas = consentimientos_luis()
    antes = len(filas)
    revocar(filas, "P-0007", T.ESCALAMIENTO_COORDINACION, en(1))
    assert len(filas) == antes + 1
    assert not vigente_por_tipo(filas, T.ESCALAMIENTO_COORDINACION, en(1))


def test_declinar_en_la_configuracion_inicial_registra_el_no_sin_fechas():
    filas = []
    fila = declinar(filas, "P-0044", T.COMPARTIR_FAMILIAR)
    assert filas == [fila] and ultimo_por_tipo(filas, T.COMPARTIR_FAMILIAR) is fila
    assert (fila.vigente, fila.otorgado_en, fila.vence_en, fila.revocado_en) == (False, None, None, None)
    assert not vigente_por_tipo(filas, T.COMPARTIR_FAMILIAR, en(1))


def test_la_configuracion_esta_pendiente_mientras_no_haya_ninguna_respuesta():
    assert configuracion_pendiente([])
    filas = []
    declinar(filas, "P-0044", T.MEDICAMENTOS)
    assert not configuracion_pendiente(filas)
    assert not configuracion_pendiente(consentimientos_luis())


# --- Medicamentos --------------------------------------------------------------------------------------


def meds():
    return [
        Medicamento(id=1, persona_id="P-0012", nombre="Pastilla de la presión", hora=time(8, 0), activo=True),
        Medicamento(id=2, persona_id="P-0012", nombre="Calcio", hora=time(19, 30), activo=True),
        Medicamento(id=3, persona_id="P-0012", nombre="Vitamina", hora=time(12, 0), activo=False),
    ]


def test_el_proximo_recordatorio_es_el_siguiente_de_hoy():
    medicamento, cuando = proximo_recordatorio(meds(), INICIO)  # lunes 09:00
    assert medicamento.nombre == "Calcio" and cuando == INICIO.replace(hour=19, minute=30)


def test_despues_del_ultimo_el_proximo_recordatorio_es_manana():
    medicamento, cuando = proximo_recordatorio(meds(), INICIO.replace(hour=21))
    assert medicamento.nombre == "Pastilla de la presión" and cuando.day == INICIO.day + 1


def test_sin_medicamentos_activos_no_hay_recordatorio():
    assert proximo_recordatorio([], INICIO) is None


def test_tomas_confirmadas_hoy_de_las_programadas():
    tomas = [
        TomaMedicamento(medicamento_id=1, fecha=INICIO.replace(hour=8, minute=5), confirmada=True),
        TomaMedicamento(medicamento_id=2, fecha=INICIO - timedelta(days=1), confirmada=True),  # ayer
    ]
    assert tomas_de_hoy(meds(), tomas, INICIO) == {"confirmadas": 1, "programadas": 2}

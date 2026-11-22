"""Resolución del familiar mencionado (docs/09 §1): nombre, apodo o parentesco."""

from app.domain.familiares import CasoMencion, FamiliarConocido, resolver_mencion

SALVADOR = FamiliarConocido("F-SALVADOR", "Salvador", "hijo", ("Chava",))
TONO = FamiliarConocido("F-TONO", "Antonio", "compadre", ("Toño", "compadre Toño"))
DE_FRANK = [SALVADOR, TONO]
LUCIA = FamiliarConocido("F-LUCIA", "Lucía", "hija", ())


def test_caso_a_el_apodo_resuelve_al_familiar_registrado():
    m = resolver_mencion("Dile al Chava que me llame en estos días.", DE_FRANK)
    assert (m.caso, m.familiar_id) == (CasoMencion.A, "F-SALVADOR")


def test_caso_a_la_tabla_de_apodos_comunes_tambien_cuenta():
    m = resolver_mencion("Que me hable el Tonio", [FamiliarConocido("F-TONO", "Antonio", "compadre", ())])
    assert m.familiar_id == "F-TONO"


def test_caso_a_el_parentesco_resuelve_si_solo_hay_uno():
    assert resolver_mencion("Avísale a mi hija que me hable.", [LUCIA]).familiar_id == "F-LUCIA"
    assert resolver_mencion("Que me llame mi compadre", DE_FRANK).familiar_id == "F-TONO"


def test_caso_b_un_nombre_que_no_esta_en_la_lista():
    m = resolver_mencion("También quisiera que mi nieta Fer me hablara.", DE_FRANK)
    assert (m.caso, m.familiar_id, m.nombre_mencionado) == (CasoMencion.B, None, "Fer")


def test_caso_d_ambiguo_cuando_hay_dos_con_el_mismo_parentesco():
    miguel = FamiliarConocido("F-MIGUEL", "Miguel", "hijo", ())
    m = resolver_mencion("Avísale a mi hijo", [SALVADOR, miguel])
    assert (m.caso, set(m.opciones)) == (CasoMencion.D, {"F-SALVADOR", "F-MIGUEL"})


def test_sin_mencion_de_familiar():
    assert resolver_mencion("Hoy amanecí tranquilo", DE_FRANK).caso == CasoMencion.NINGUNA


def test_un_nombre_dentro_de_otra_palabra_no_cuenta():
    ana = FamiliarConocido("F-ANA", "Ana", "hija", ())
    assert resolver_mencion("Esta semana estuvo bonita", [ana]).caso == CasoMencion.NINGUNA


# --- Auditoría de privacidad (hallazgo 2): solo un nombre puede quedar como "nombre mencionado" --------


import pytest  # noqa: E402


@pytest.mark.parametrize(
    "frase",
    [
        "Mi hija llamó ayer",
        "Mi nieto vino a verme",
        "Mi hermana dice que ya viene",
        "Mi sobrina trabaja mucho",
        "Mi hijo está bien",
        "Mi nieta tiene examen",
        "Mi compadre también se enfermó",
    ],
)
def test_una_palabra_comun_despues_del_parentesco_no_se_toma_como_nombre(frase):
    assert resolver_mencion(frase, DE_FRANK).nombre_mencionado is None

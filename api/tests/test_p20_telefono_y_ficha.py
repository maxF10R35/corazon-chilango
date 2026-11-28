"""P20: el teléfono de un contacto nuevo con 10 dígitos (#42, docs/09 §2) y agregar rasgos a la ficha (#44): la
persona los escribe (confirmados) y el familiar principal los propone (docs/03 casos 17 y 18). Cochi recibe todos los
rasgos confirmados de un campo."""

import pytest
from sqlmodel import Session, select

from app import repositorio as repo
from app.domain.telefono import normalizar_telefono
from app.models import Familiar, RasgoFicha

from .api_demo import CHELO, COORD, FRANK, SALVADOR, TONO, iniciar

CONTACTOS = "/personas/P-0031/contactos"
FICHA_FRANK = "/personas/P-0031/ficha"
FICHA_CHELO = "/personas/P-0044/ficha"
FER = {"nombre_pila": "Fer", "parentesco": "nieta", "correo": "fer@ejemplo.com", "apodos": ["Fer"]}


# --- Teléfono de 10 dígitos (#42) ----------------------------------------------------------------------------------


@pytest.mark.parametrize("escrito", ["5500000403", "+52 55 0000 0403", " 55 0000 0403 "])
def test_el_telefono_con_10_digitos_se_guarda_con_el_formato_de_la_semilla(cliente, motor, escrito):
    alta = cliente.post(CONTACTOS, json={**FER, "telefono": escrito}, headers=SALVADOR)
    assert alta.status_code == 201, alta.text
    with Session(motor) as bd:
        assert bd.get(Familiar, alta.json()["familiar_id"]).telefono == "+52 55 0000 0403"


@pytest.mark.parametrize("escrito", ["550000040", "55000004031", "5512345678", "+52 5512345678", "55 0000 04a3", ""])
def test_un_telefono_que_no_tiene_10_digitos_ficticios_se_rechaza(cliente, escrito):
    alta = cliente.post(CONTACTOS, json={**FER, "telefono": escrito}, headers=SALVADOR)
    assert alta.status_code == 422
    assert "Usa" not in alta.text  # trato de usted (regla 9)


def test_el_primer_familiar_de_la_configuracion_inicial_tambien_acepta_10_digitos(cliente):
    paty = {"nombre_pila": "Paty", "parentesco": "hija", "telefono": "5500000441", "correo": "paty@ejemplo.com"}
    assert cliente.post("/personas/P-0044/contactos", json=paty, headers=CHELO).status_code == 201


# --- La persona agrega un rasgo (caso 17) --------------------------------------------------------------------------


def rasgos(cliente, ruta=FICHA_FRANK, quien=FRANK, campo=None):
    todos = cliente.get(ruta, headers=quien).json()
    return [r for r in todos if campo is None or r["campo"] == campo]


@pytest.mark.parametrize(
    "campo",
    ["nombre_preferido", "trato", "estilo", "diccionario_personal", "temas_que_alegran", "temas_sensibles", "habitual", "preferencias"],
)
def test_la_persona_agrega_cualquiera_de_los_8_campos_y_queda_confirmado(cliente, campo):
    valor = "tú" if campo == "trato" else "  le gusta   platicar de sus plantas "
    r = cliente.post(FICHA_CHELO, json={"campo": campo, "valor": valor}, headers=CHELO)
    assert r.status_code == 201, r.text
    rasgo = r.json()
    assert (rasgo["estado"], rasgo["origen"], rasgo["editado_por"]) == ("confirmado", "formulario", None)
    assert rasgo["valor"] == ("tú" if campo == "trato" else "le gusta platicar de sus plantas")


def test_lo_que_agrega_la_persona_llega_a_cochi_en_la_siguiente_platica(cliente, motor):
    cliente.post(FICHA_FRANK, json={"campo": "nombre_preferido", "valor": "Panchito"}, headers=FRANK)
    assert "Panchito" in iniciar(cliente, FRANK)["saludo"]
    assert [r["valor"] for r in rasgos(cliente, campo="nombre_preferido")] == ["Panchito"]  # reemplazó a «Frank»


def test_un_valor_vacio_largo_o_un_trato_que_no_es_usted_ni_tu_se_rechaza(cliente):
    for cuerpo in (
        {"campo": "habitual", "valor": "   "},
        {"campo": "habitual", "valor": "a" * 201},
        {"campo": "trato", "valor": "vos"},
        {"campo": "no_existe", "valor": "algo"},
    ):
        assert cliente.post(FICHA_CHELO, json=cuerpo, headers=CHELO).status_code == 422


# --- El familiar principal propone un rasgo (caso 18) --------------------------------------------------------------


def test_el_principal_propone_un_rasgo_y_cochi_no_lo_usa_hasta_que_la_persona_lo_confirma(cliente, motor):
    r = cliente.post(FICHA_FRANK, json={"campo": "temas_sensibles", "valor": "la venta de su casa"}, headers=SALVADOR)
    assert r.status_code == 201, r.text
    propuesto = r.json()
    assert (propuesto["estado"], propuesto["origen"], propuesto["editado_por"]) == ("propuesto", "familiar", "F-SALVADOR")
    with Session(motor) as bd:
        assert "temas_sensibles" not in repo.ficha_confirmada(bd, "P-0031")
    assert cliente.post(f"{FICHA_FRANK}/{propuesto['id']}/confirmar", headers=FRANK).status_code == 200
    with Session(motor) as bd:
        assert repo.ficha_confirmada(bd, "P-0031")["temas_sensibles"] == "la venta de su casa"


def test_el_nombre_que_propone_el_principal_no_cambia_nada_hasta_que_la_persona_lo_confirma(cliente):
    paco = cliente.post(FICHA_FRANK, json={"campo": "nombre_preferido", "valor": "Paco"}, headers=SALVADOR).json()
    assert "Paco" not in iniciar(cliente, FRANK)["saludo"]
    assert {(r["valor"], r["estado"]) for r in rasgos(cliente, campo="nombre_preferido")} == {("Frank", "confirmado"), ("Paco", "propuesto")}
    cliente.post(f"{FICHA_FRANK}/{paco['id']}/confirmar", headers=FRANK)
    assert [(r["valor"], r["estado"]) for r in rasgos(cliente, campo="nombre_preferido")] == [("Paco", "confirmado")]
    assert "Paco" in iniciar(cliente, FRANK)["saludo"]


def test_si_la_persona_lo_rechaza_no_llega_a_cochi(cliente, motor):
    propuesto = cliente.post(FICHA_FRANK, json={"campo": "estilo", "valor": "le gusta que le hablen derecho"}, headers=SALVADOR).json()
    cliente.post(f"{FICHA_FRANK}/{propuesto['id']}/rechazar", headers=FRANK)
    with Session(motor) as bd:
        assert "derecho" not in repo.ficha_confirmada(bd, "P-0031").get("estilo", "")


@pytest.mark.parametrize("quien", [TONO, COORD], ids=["alterno", "coordinacion"])
def test_el_alterno_y_coordinacion_no_proponen_rasgos(cliente, quien):
    cuerpo = {"campo": "estilo", "valor": "le gusta bromear"}
    assert cliente.post(FICHA_FRANK, json=cuerpo, headers=quien).status_code == 403


# --- Cochi recibe todos los confirmados de un campo ----------------------------------------------------------------


def test_cochi_recibe_todos_los_temas_confirmados_y_un_solo_nombre(cliente, motor):
    for campo, valor in (
        ("temas_que_alegran", "sus nietos"),
        ("temas_que_alegran", "las plantas"),
        ("nombre_preferido", "Chelo"),
        ("nombre_preferido", "Chelito"),
    ):
        cliente.post(FICHA_CHELO, json={"campo": campo, "valor": valor}, headers=CHELO)
    with Session(motor) as bd:
        ficha = repo.ficha_confirmada(bd, "P-0044")
        assert ficha["temas_que_alegran"] == "sus nietos; las plantas"
        assert ficha["nombre_preferido"] == "Chelito"
        assert len(bd.exec(select(RasgoFicha).where(RasgoFicha.persona_id == "P-0044")).all()) == 3


# --- Dominio: normalizar el teléfono (sin FastAPI) -----------------------------------------------------------------


@pytest.mark.parametrize(
    ("escrito", "guardado"),
    [("5500000441", "+52 55 0000 0441"), ("+525500000441", "+52 55 0000 0441"), ("55 0000 0441", "+52 55 0000 0441")],
)
def test_normalizar_telefono(escrito, guardado):
    assert normalizar_telefono(escrito) == guardado


@pytest.mark.parametrize("escrito", ["55-0000-0441", "(55) 0000 0441", "5200000441", "+1 5500000441", "55000004410"])
def test_normalizar_telefono_rechaza_lo_que_no_es_ficticio_de_10_digitos(escrito):
    with pytest.raises(ValueError):
        normalizar_telefono(escrito)

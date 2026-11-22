"""Seudonimización reversible antes de enviar un turno a un proveedor de IA (auditoría, hallazgo 1).

El proveedor nunca ve nombres ni apodos reales: recibe fichas ([PERSONA], [FAMILIAR_1]) y el parentesco.
La tabla de equivalencias solo vive en memoria durante el turno y sirve para devolver los nombres.
"""

from app.domain.familiares import FamiliarConocido
from app.domain.seudonimos import contexto_familiares, reidentificar, seudonimizar

SALVADOR = FamiliarConocido("F-SALVADOR", "Salvador", "hijo", ("Chava",))
TONO = FamiliarConocido("F-TONO", "Antonio", "compadre", ("Toño", "compadre Toño"))
LUCIA = FamiliarConocido("F-LUCIA", "Lucía", "hija", ())
DE_FRANK = [SALVADOR, TONO]


def test_los_nombres_y_apodos_de_la_familia_se_cambian_por_fichas():
    s = seudonimizar("Dile al Chava y a Salvador que me llame, y a mi compadre Toño también", "Frank", DE_FRANK)
    assert "Chava" not in s.texto and "Salvador" not in s.texto and "Toño" not in s.texto
    assert s.texto.count("[FAMILIAR_1]") == 2 and "[FAMILIAR_2]" in s.texto


def test_el_nombre_de_la_persona_se_cambia_por_su_ficha():
    s = seudonimizar("Soy Frank, ¿cómo estás?", "Frank", DE_FRANK)
    assert s.texto == "Soy [PERSONA], ¿cómo estás?"


def test_no_importan_acentos_ni_mayusculas():
    s = seudonimizar("hablé con LUCIA y con lucía", "Carmen", [LUCIA])
    assert s.texto == "hablé con [FAMILIAR_1] y con [FAMILIAR_1]"


def test_los_apodos_comunes_de_la_tabla_tambien_se_cambian():
    s = seudonimizar("Que me hable el Tonio", "Frank", DE_FRANK)
    assert "Tonio" not in s.texto and "[FAMILIAR_2]" in s.texto


def test_un_nombre_dentro_de_otra_palabra_no_se_toca():
    ana = FamiliarConocido("F-ANA", "Ana", "hija", ())
    assert seudonimizar("Esta semana vino Ana", "Luis", [ana]).texto == "Esta semana vino [FAMILIAR_1]"


def test_la_respuesta_del_proveedor_recupera_los_nombres():
    s = seudonimizar("Dile al Chava que me llame", "Frank", DE_FRANK)
    respuesta = "Claro, [PERSONA]: le aviso a [FAMILIAR_1]."
    assert reidentificar(respuesta, s.mapa) == "Claro, Frank: le aviso a Salvador."


def test_al_proveedor_solo_se_le_describen_fichas_y_parentescos():
    contexto = contexto_familiares(DE_FRANK)
    assert contexto == [
        {"ficha": "[FAMILIAR_1]", "parentesco": "hijo"},
        {"ficha": "[FAMILIAR_2]", "parentesco": "compadre"},
    ]
    assert "Salvador" not in str(contexto) and "F-SALVADOR" not in str(contexto)

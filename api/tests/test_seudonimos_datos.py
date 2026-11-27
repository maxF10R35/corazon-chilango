"""Correos, teléfonos y direcciones no salen a Claude (auditoría de privacidad de P16)."""

import pytest

from app.domain.seudonimos import ocultar_datos


@pytest.mark.parametrize(
    "texto, esperado",
    [
        ("mi correo es frank@ejemplo.com, escríbame", "mi correo es [CORREO], escríbame"),
        ("el 55 1234 5678 es de mi vecina", "el [TELEFONO] es de mi vecina"),
        ("llámele al +52 55 0000 0042", "llámele al [TELEFONO]"),
        ("su cel es 5512345678", "su cel es [TELEFONO]"),
        ("vivo en la calle Morelos 12, cerca del mercado", "vivo en la [DIRECCION], cerca del mercado"),
        ("en Avenida Universidad número 3000", "en [DIRECCION]"),
        ("en la privada de los Pinos #4B", "en la [DIRECCION]"),
    ],
)
def test_oculta_correos_telefonos_y_direcciones(texto, esperado):
    assert ocultar_datos(texto) == esperado


@pytest.mark.parametrize(
    "texto",
    [
        "Tengo 85 años y me tomo la pastilla a las 19:30.",
        "La Línea de la Vida atiende las 24 horas.",
        "El 26/11/2026 fui al doctor y pagué $1,500.",
        "Vivo en esta calle desde hace mucho.",
        "Me gusta caminar por la avenida en la tarde.",
    ],
)
def test_no_toca_horas_fechas_edades_ni_menciones_sin_numero(texto):
    assert ocultar_datos(texto) == texto

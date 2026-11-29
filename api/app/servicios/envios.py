"""Envíos a otras empresas (P23): avisos push (Firebase) y correos. Corren en segundo plano, fuera de la petición:
así una red lenta no detiene la app y «Olvidé mi PIN» tarda lo mismo exista o no la cuenta. Si un envío falla, solo
queda el tipo de error en el registro, nunca a quién ni qué."""

import logging
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor

registro = logging.getLogger("corazon.envios")

sincrono = False  # las pruebas lo prenden (tests/conftest.py): todo corre en el mismo hilo
_ejecutor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="envios")


def _seguro(funcion: Callable[..., object], *args: object) -> None:
    try:
        funcion(*args)
    except Exception as error:  # noqa: BLE001  (un envío fallido nunca tumba la API)
        registro.error("Falló un envío: %s", type(error).__name__)


def despachar(funcion: Callable[..., object], *args: object) -> None:
    if sincrono:
        _seguro(funcion, *args)
    else:
        _ejecutor.submit(_seguro, funcion, *args)

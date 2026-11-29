"""Manda un correo de prueba (P23, docs/CONFIGURAR_AVISOS_Y_CORREO.md §3). El texto es fijo: no lleva nada de nadie.

  # Al buzón de pruebas (no sale a internet; se ve en http://localhost:8025):
  docker compose --profile correo up -d mailpit
  docker compose run --rm api python -m scripts.probar_correo --buzon fer@ejemplo.com

  # De verdad, con el correo de api/.env (Gmail), solo a la dirección que usted escriba:
  docker compose run --rm api python -m scripts.probar_correo su.correo@gmail.com

Nunca imprime la contraseña ni los datos de api/.env; si falla, solo dice el tipo de error.
"""

import argparse
import sys

from app.config import get_settings
from app.domain.correo import es_ficticio, normalizar_correo
from app.servicios import correo


def main(argumentos: list[str] | None = None) -> int:
    lector = argparse.ArgumentParser(description="Manda un correo de prueba de la app.")
    lector.add_argument("para", help="a qué correo (el suyo)")
    lector.add_argument("--buzon", action="store_true", help="al buzón de pruebas Mailpit, sin salir a internet")
    opciones = lector.parse_args(argumentos)
    try:
        para = normalizar_correo(opciones.para)
    except ValueError:
        print("Ese correo no tiene forma de correo (nombre@correo.com).")
        return 2
    if opciones.buzon:
        enviador = correo.EnviadorSMTP("mailpit", 1025, "", "", get_settings().smtp_remitente)
    else:
        enviador = correo.enviador_actual()
        if enviador is None:
            print("El correo no está configurado: faltan SMTP_SERVIDOR y los demás datos en api/.env (guía §2).")
            return 1
        if es_ficticio(para):
            print("Los correos @ejemplo.com son ficticios: solo se mandan al buzón de pruebas (--buzon).")
            return 2
    asunto, cuerpo = correo.texto("correo_prueba")
    try:
        enviador.enviar(para, asunto, cuerpo)
    except Exception as error:  # noqa: BLE001  (solo el tipo: el mensaje podría traer datos del servidor)
        print(f"No se pudo mandar: {type(error).__name__}. Revise los datos de api/.env (guía §2).")
        return 1
    destino = "al buzón de pruebas (http://localhost:8025)" if opciones.buzon else f"a {para}"
    print(f"Listo: se mandó el correo de prueba {destino}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

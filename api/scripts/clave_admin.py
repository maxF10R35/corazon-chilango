"""Escribe en api/.env el hash de la contraseña de Administración (P18). La contraseña no se muestra ni se guarda.

Desde la raíz del repo:
    docker compose run --rm api python -m scripts.clave_admin
Después: docker compose restart api (la API lee api/.env solo al arrancar).
"""

import getpass
import re
from pathlib import Path

from app.domain.clave_admin import generar_hash

ENV = Path(".env")


def main() -> None:
    clave = getpass.getpass("Contraseña de Administración: ")
    if not clave:
        raise SystemExit("No se escribió ninguna contraseña.")
    if getpass.getpass("Repítala: ") != clave:
        raise SystemExit("No coinciden; no se cambió nada.")
    linea = f"ADMIN_CLAVE_HASH={generar_hash(clave)}"
    texto = ENV.read_text(encoding="utf-8") if ENV.exists() else ""
    if re.search(r"^ADMIN_CLAVE_HASH=.*$", texto, flags=re.M):
        texto = re.sub(r"^ADMIN_CLAVE_HASH=.*$", linea, texto, flags=re.M)
    else:
        texto = texto.rstrip("\n") + ("\n" if texto else "") + linea + "\n"
    ENV.write_text(texto, encoding="utf-8")
    print("Listo: el hash quedó en api/.env. Reinicie la API: docker compose restart api")


if __name__ == "__main__":
    main()

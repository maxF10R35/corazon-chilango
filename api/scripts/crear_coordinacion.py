"""Crea la cuenta de Coordinación del piloto para el modo real (P21, docs/01 §9). Coordinación no se registra en la
app: su cuenta la crea el equipo. La contraseña no se muestra ni se guarda en claro (solo su hash, en la base).

Desde la raíz del repo, con la base del modo real (DATABASE_URL apuntando a ella):
    docker compose run --rm -e DATABASE_URL=sqlite:////code/real.db api \\
        python -m scripts.crear_coordinacion --correo coordinacion@ejemplo.com
"""

import argparse
import getpass

from sqlmodel import Session

from app.db import crear_tablas, engine
from app.domain import clock
from app.domain.cuentas import DatoInvalido
from app.servicios.cuentas import Conflicto, crear_coordinacion


def main() -> None:
    argumentos = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    argumentos.add_argument("--correo", required=True, help="correo ficticio @ejemplo.com (regla 10)")
    argumentos.add_argument("--id", default="C-COY01")
    argumentos.add_argument("--nombre", default="Coordinación Coyoacán")
    argumentos.add_argument("--horario", default="lun-vie 09:00-18:00; sáb 10:00-15:00")
    datos = argumentos.parse_args()
    clave = getpass.getpass("Contraseña de Coordinación (al menos 8 caracteres): ")
    if getpass.getpass("Repítala: ") != clave:
        raise SystemExit("No coinciden; no se creó nada.")
    crear_tablas()
    try:
        with Session(engine) as db:
            crear_coordinacion(
                db, coordinador_id=datos.id, nombre=datos.nombre, horario=datos.horario,
                correo=datos.correo, contrasena=clave, ahora=clock.ahora_real(),
            )
    except DatoInvalido as e:
        raise SystemExit(f"Dato inválido: {e}") from None
    except Conflicto:
        raise SystemExit("Ese correo ya tiene cuenta; no se creó nada.") from None
    print(f"Listo: Coordinación {datos.id} entra con {datos.correo}.")


if __name__ == "__main__":
    main()

"""Usuarios de la autenticación simulada: los de la semilla y los contactos nuevos que ya activaron su cuenta."""

from typing import Any

from sqlmodel import Session, col, select

from ..models import Familiar, Vinculo
from ..models.enums import EstadoVinculo
from ..seed import usuarios_demo


def usuarios_disponibles(db: Session) -> list[dict[str, Any]]:
    semilla = usuarios_demo()
    conocidos = {u["id"] for u in semilla}
    activos = db.exec(
        select(Vinculo.familiar_id).where(
            col(Vinculo.estado).in_([EstadoVinculo.ACEPTADO, EstadoVinculo.AUTORIZADO])
        )
    ).all()
    nuevos = []
    for familiar_id in sorted(set(activos) - conocidos):
        familiar = db.get(Familiar, familiar_id)
        nuevos.append({"id": familiar.id, "rol": "familiar", "etiqueta": f"{familiar.nombre_pila} (contacto nuevo)"})
    # Antes de Coordinación y Demo, como el resto de familiares.
    posicion = next((i for i, u in enumerate(semilla) if u["rol"] != "persona_mayor" and u["rol"] != "familiar"), len(semilla))
    return semilla[:posicion] + nuevos + semilla[posicion:]

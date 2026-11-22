from typing import Any

from fastapi import APIRouter

from ..servicios.usuarios import usuarios_disponibles
from .dependencias import BD

router = APIRouter(prefix="/auth", tags=["autenticación simulada"])


@router.get("/demo")
def usuarios(db: BD) -> list[dict[str, Any]]:
    """Lista de usuarios ficticios para elegir en el login (autenticación simulada, sin encabezado).
    Incluye a los contactos nuevos que ya activaron su cuenta."""
    return usuarios_disponibles(db)

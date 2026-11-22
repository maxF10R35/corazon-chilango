from typing import Any

from fastapi import APIRouter

from ..seed import usuarios_demo

router = APIRouter(prefix="/auth", tags=["autenticación simulada"])


@router.get("/demo")
def usuarios() -> list[dict[str, Any]]:
    """Lista de usuarios ficticios para elegir en el login (autenticación simulada, sin encabezado)."""
    return usuarios_demo()

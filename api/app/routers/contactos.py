"""Activación de un contacto nuevo con el enlace de un solo uso (docs/09 §2). No lleva X-Demo-User: quien la
usa todavía no tiene cuenta. Después de activar, entra a la lista de usuarios de demo, sin acceso a datos."""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..domain import clock
from ..servicios import contactos
from .dependencias import BD

router = APIRouter(prefix="/contactos", tags=["contactos"])


class Activacion(BaseModel):
    token: str = Field(min_length=1, max_length=200)


@router.post("/activar")
def activar(cuerpo: Activacion, db: BD) -> dict[str, str]:
    try:
        vinculo = contactos.activar(db, cuerpo.token, clock.ahora())
    except contactos.TokenInvalido:
        raise HTTPException(404, "Ese enlace no existe.") from None
    except contactos.TokenUsadoOVencido:
        raise HTTPException(410, "Ese enlace ya se usó o ya venció. Pida uno nuevo.") from None
    return {"familiar_id": vinculo.familiar_id, "estado": vinculo.estado.value}

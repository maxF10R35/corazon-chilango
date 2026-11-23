"""Perfil de Coordinación (P09): nombre y horario de cobertura con el reloj simulado. Fuera de horario solo se
informa cuándo vuelve a haber servicio; las alertas y sus plazos no cambian (decisión del equipo en P09)."""

from typing import Any

from fastapi import APIRouter, HTTPException

from ..domain import clock
from ..domain.horario import DIAS, en_horario, leer_horario, proxima_apertura
from ..domain.permisos import Accion, Recurso
from ..models import Coordinador
from .dependencias import BD, ActorActual, exigir
from .formato import iso

router = APIRouter(prefix="/coordinacion", tags=["coordinacion"])


@router.get("")
def perfil(actor: ActorActual, db: BD) -> dict[str, Any]:
    ahora = clock.ahora()
    exigir(actor, Accion.VER_HORARIO_COORDINACION, Recurso(ctx=None, ahora=ahora), "Solo Coordinación consulta su horario.")
    coordinador = db.get(Coordinador, actor.id)
    if coordinador is None:
        raise HTTPException(404, "No existe esa coordinación.")
    horario = leer_horario(coordinador.horario_cobertura)
    return {
        "id": coordinador.id,
        "nombre": coordinador.nombre,
        # Los 7 días (lunes = 1); sin servicio, desde y hasta en null. La app arma "Lunes a viernes, de 9:00 a 18:00".
        "horario": [
            {
                "dia": dia,
                "desde": horario[dia].desde.strftime("%H:%M") if dia in horario else None,
                "hasta": horario[dia].hasta.strftime("%H:%M") if dia in horario else None,
            }
            for dia in sorted(DIAS.values())
        ],
        "en_horario": en_horario(horario, ahora),
        "abre_en": iso(proxima_apertura(horario, ahora)),
    }

"""Administración (P18, docs/03 y docs/04 §3): solo el rol Administración, que entra con contraseña. Solo números y
valores cerrados; nunca texto de pláticas ni datos de una persona."""

import asyncio
from typing import Annotated, Any

from fastapi import APIRouter, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from .. import repositorio as repo
from ..config import get_settings
from ..domain import clock
from ..domain.permisos import Accion, Recurso
from ..servicios import administracion as admin
from ..servicios import voz as servicio_voz
from . import sesiones as router_sesiones
from .dependencias import BD, ActorActual, exigir

router = APIRouter(prefix="/admin", tags=["administración"])

ESPERA_VOZ_S = 2.5
SIN_PERMISO = "Solo Administración puede ver o cambiar esto."


class Entrada(BaseModel):
    clave: str = Field(min_length=1, max_length=200)


class Interruptor(BaseModel):
    valor: bool


def _exigir(actor, accion: Accion) -> None:
    exigir(actor, accion, Recurso(ctx=None, ahora=clock.ahora()), SIN_PERMISO)


def _interruptores(db) -> dict[str, Any]:
    ia = router_sesiones.servicio.ia
    vigentes = repo.interruptores(db, {"cochi_ia": ia.cochi_activa, "clasificador_ia": ia.clasificador_activo})
    historial = [
        {"clave": f.clave, "valor": f.valor, "fecha": clock.en_cdmx(f.fecha).isoformat(), "actor_id": f.actor_id}
        for f in repo.historial_interruptores(db)
    ]
    return {"vigentes": vigentes, "historial": historial, "aplica": "siguiente_platica"}


@router.post("/entrar")
def entrar(cuerpo: Entrada) -> dict[str, Any]:
    """Sin encabezados. 401 con los intentos que quedan; 429 con la espera (5 min, luego 10 min, luego 1 h)."""
    try:
        token, duracion = admin.entrar(cuerpo.clave)
    except admin.SinClaveConfigurada:
        raise HTTPException(503, {"motivo": "sin_clave_configurada", "mensaje": "Falta configurar la contraseña."}) from None
    except admin.EsperaPorIntentos as e:
        raise HTTPException(429, {"motivo": "espera", "espera_s": round(e.espera_s)}) from None
    except admin.ClaveIncorrecta as e:
        codigo = 429 if e.espera_s else 401
        raise HTTPException(
            codigo, {"motivo": "espera" if e.espera_s else "clave", "intentos_restantes": e.intentos_restantes, "espera_s": round(e.espera_s)}
        ) from None
    return {"sesion": token, "vence_en_s": round(duracion)}


@router.post("/salir")
def salir(x_admin_token: Annotated[str | None, Header()] = None) -> dict[str, bool]:
    admin.salir(x_admin_token)
    return {"ok": True}


@router.get("")
async def resumen(actor: ActorActual, db: BD) -> dict[str, Any]:
    """Todo lo de la pantalla en una sola consulta."""
    _exigir(actor, Accion.VER_ADMINISTRACION)
    ia = router_sesiones.servicio.ia
    ia.contabilidad.volcar(db)  # lo pendiente queda en la base antes de contar
    try:
        voz = await asyncio.wait_for(run_in_threadpool(servicio_voz.diagnostico, ESPERA_VOZ_S), ESPERA_VOZ_S + 0.5)
    except TimeoutError:
        voz = {**servicio_voz.SIN_VOZ, "responde": False, "dispositivo": None, "modelo_voz_a_texto": None, "motor_cochi": None}
    ajustes = get_settings()
    error = ia.contabilidad.ultimo_error
    return {
        "servicios": {
            "api": {"ok": True, "modo": ajustes.modo},
            "voz": voz,
            "ia": {
                "clave_configurada": bool(ajustes.anthropic_api_key),
                "modelo_cochi": ajustes.ia_modelo_cochi,
                "modelo_clasificador": ajustes.ia_modelo_clasificador,
                "ultima_respuesta": ia.contabilidad.ultima_ok,
                "ultimo_error": {"motivo": error[0], "fecha": error[1]} if error else None,
                "tope_alcanzado": ia.tope_alcanzado(),
            },
        },
        "interruptores": _interruptores(db),
        "usuarios": admin.usuarios(db),
        "uso": admin.uso(db),
        "parametros": admin.parametros(),
    }


@router.put("/interruptores/{clave}")
def cambiar_interruptor(clave: str, cuerpo: Interruptor, actor: ActorActual, db: BD) -> dict[str, Any]:
    """Vale para todos desde la siguiente plática; la que está en curso sigue como empezó."""
    _exigir(actor, Accion.CAMBIAR_INTERRUPTOR)
    if clave not in repo.INTERRUPTORES:
        raise HTTPException(404, "No existe ese interruptor.")
    repo.guardar_interruptor(db, clave, cuerpo.valor, actor.id, clock.ahora_real())
    return _interruptores(db)


@router.post("/probar-ia")
async def probar_ia(actor: ActorActual, db: BD) -> dict[str, Any]:
    """Una llamada mínima a Claude (cuenta para el tope). No lleva datos de nadie."""
    _exigir(actor, Accion.VER_ADMINISTRACION)
    ia = router_sesiones.servicio.ia
    ia.contabilidad.volcar(db)
    resultado = await run_in_threadpool(ia.probar)
    ia.contabilidad.volcar(db)
    return resultado

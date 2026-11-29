"""Quién recibe un aviso push (P23, docs/03 caso 26): la misma regla que ver la alerta. Lógica pura, sin base ni red.

Lo reciben los familiares y Coordinación a quienes la alerta quedó notificada (al crearse, al escalar al siguiente o a
todos en una R4 inminente) mientras sigue abierta; nunca la persona mayor. `Alerta.avisados_push` guarda a quién ya se
le avisó, para no repetirlo cuando la misma alerta suma evidencia o sube de nivel.
"""

from datetime import datetime

from ..models import Alerta
from .contexto import ESTADOS_ABIERTOS, ContextoPersona
from .permisos import Accion, Actor, Recurso, Rol, puede


def destinatarios(ctx: ContextoPersona, alerta: Alerta, ahora: datetime) -> set[str]:
    if alerta.estado not in ESTADOS_ABIERTOS:
        return set()
    recurso = Recurso(ctx=ctx, ahora=ahora, alerta=alerta)
    candidatos = [Actor(v.familiar_id, Rol.FAMILIAR) for v in ctx.vinculos]
    if ctx.coordinador_id:
        candidatos.append(Actor(ctx.coordinador_id, Rol.COORDINACION))
    return {actor.id for actor in candidatos if puede(actor, Accion.VER_ALERTA, recurso)}


def por_avisar(ctx: ContextoPersona, alerta: Alerta, ahora: datetime) -> list[str]:
    """Los que la recibieron y todavía no tienen su aviso push."""
    return sorted(destinatarios(ctx, alerta, ahora) - set(alerta.avisados_push))

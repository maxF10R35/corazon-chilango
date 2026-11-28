"""Alta de un contacto nuevo y activación con enlace de un solo uso (docs/09 §2, D10).

El token nunca se guarda en claro en la BD (solo su hash). En la demo no se envían correos: el enlace queda en
un buzón simulado en memoria que solo ve el Panel de demo (GET /demo/enlaces) y se vacía al reiniciar. En modo real
(P21) es un código legible de un solo uso que se muestra una vez a quien agregó al familiar, para compartirlo.
"""

import hashlib
import re
import secrets
from datetime import datetime, timedelta

from sqlmodel import Session, select

from ..archivos_semilla import leer_json_semilla
from ..domain.contexto import ContextoPersona
from ..domain.cuentas import nuevo_codigo
from ..domain.estados import EventoTransicion, transicionar
from ..domain.texto import normalizar
from ..models import AccionFamiliar, Alerta, Familiar, TokenActivacion, Vinculo
from ..models.enums import AltaPor, EstadoVinculo, Regla, TipoAccion
from .. import repositorio as repo

BUZON: list[dict[str, str]] = []  # correos simulados: solo en memoria, solo para la demo


class TokenInvalido(LookupError):
    pass


class TokenUsadoOVencido(ValueError):
    pass


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def nuevo_id(db: Session, nombre: str) -> str:
    base = "F-" + re.sub(r"[^A-Z0-9]+", "-", normalizar(nombre).upper()).strip("-")
    candidato, n = base, 2
    while db.get(Familiar, candidato) is not None:
        candidato, n = f"{base}-{n}", n + 1
    return candidato


def dar_de_alta(
    db: Session,
    ctx: ContextoPersona,
    actor_id: str,
    datos: dict,
    ahora: datetime,
    alerta_r5: Alerta | None = None,
    *,
    con_codigo: bool = False,
) -> tuple[Familiar, str | None]:
    """Devuelve el familiar y, en modo real (`con_codigo`), su código de invitación para mostrarlo una sola vez."""
    familiar = Familiar(
        id=nuevo_id(db, datos["nombre_pila"]),
        nombre_pila=datos["nombre_pila"],
        telefono=datos["telefono"],
        correo=datos["correo"],
        apodos=list(datos.get("apodos", [])),
    )
    db.add(familiar)
    db.add(
        Vinculo(
            persona_id=ctx.persona_id,
            familiar_id=familiar.id,
            parentesco=datos["parentesco"],
            orden=None,
            estado=EstadoVinculo.INVITADO,
            alta_por=_alta_por(ctx, actor_id),
            fecha_estado=ahora,
        )
    )
    token = nuevo_codigo() if con_codigo else secrets.token_urlsafe(24)
    horas = leer_json_semilla("config_reglas.json")["contactos"]["token_activacion_horas"]
    db.add(TokenActivacion(familiar_id=familiar.id, hash_token=_hash(token), expira_en=ahora + timedelta(hours=horas)))
    if not con_codigo:  # el buzón simulado es solo de la demo
        BUZON.append({"familiar_id": familiar.id, "correo": familiar.correo, "token": token,
                      "enlace": f"/contactos/activar?token={token}"})
    if alerta_r5 is not None:
        db.add(AccionFamiliar(alerta_id=alerta_r5.id, actor_id=actor_id, tipo=TipoAccion.AGREGUE_CONTACTO, fecha=ahora))
        eventos = transicionar(
            alerta_r5, EventoTransicion.ATENDER, actor_id, ahora, motivo=f"Agregó a {familiar.nombre_pila}"
        )
        repo.guardar_eventos(db, alerta_r5, eventos)
    db.commit()
    return familiar, token if con_codigo else None


def _alta_por(ctx: ContextoPersona, actor_id: str) -> AltaPor:
    if actor_id == ctx.persona_id:
        return AltaPor.PERSONA
    vinculo = ctx.vinculo_de(actor_id)
    if ctx.registrada_por == actor_id and (vinculo is None or vinculo.estado != EstadoVinculo.AUTORIZADO):
        return AltaPor.CUIDADOR  # P21: el cuidador que la registró, antes de que ella lo autorice
    return AltaPor.FAMILIAR_PRINCIPAL


def r5_valida(alerta: Alerta | None, persona_id: str) -> bool:
    return alerta is not None and alerta.regla == Regla.R5 and alerta.persona_id == persona_id


def _registro(db: Session, token: str) -> TokenActivacion | None:
    return db.exec(select(TokenActivacion).where(TokenActivacion.hash_token == _hash(token))).first()


def _vencido(registro: TokenActivacion, ahora: datetime) -> bool:
    return registro.expira_en <= ahora


def estado_del_enlace(db: Session, token: str, ahora: datetime) -> str:
    """Para el Panel de demo: "sin_usar", "usado" o "vencido" (con la misma regla que `activar`)."""
    registro = _registro(db, token)
    if registro is None or registro.usado_en is not None:
        return "usado"
    return "vencido" if _vencido(registro, ahora) else "sin_usar"


def activar(db: Session, token: str, ahora: datetime) -> Vinculo:
    registro = _registro(db, token)
    if registro is None:
        raise TokenInvalido()
    if registro.usado_en is not None or _vencido(registro, ahora):
        raise TokenUsadoOVencido()
    registro.usado_en = ahora
    vinculo = db.exec(
        select(Vinculo).where(Vinculo.familiar_id == registro.familiar_id, Vinculo.estado == EstadoVinculo.INVITADO)
    ).first()
    vinculo.estado = EstadoVinculo.ACEPTADO  # activó su cuenta, todavía sin acceso (docs/09 §2)
    vinculo.fecha_estado = ahora
    db.add(registro)
    db.add(vinculo)
    db.commit()
    return vinculo


def vaciar_buzon() -> None:
    BUZON.clear()

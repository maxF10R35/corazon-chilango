"""Alta de un contacto nuevo y activación con enlace de un solo uso (docs/09 §2, D10).

El token nunca se guarda en claro en la BD (solo su hash). En la demo no se envían correos: el enlace queda en
un buzón simulado en memoria que solo ve el Panel de demo (GET /demo/enlaces) y se vacía al reiniciar. En modo real
(P21) es un código legible de un solo uso que se muestra una vez a quien agregó al familiar, para compartirlo.
"""

import hashlib
import secrets
from datetime import datetime, timedelta

from sqlmodel import Session, select

from ..archivos_semilla import leer_json_semilla
from ..domain.clock import en_cdmx
from ..domain.contexto import ContextoPersona
from ..domain.cuentas import nuevo_codigo
from ..domain.estados import EventoTransicion, transicionar
from ..config import get_settings
from ..models import AccionFamiliar, Alerta, Cuenta, EventoTecnico, Familiar, Persona, TokenActivacion, Vinculo
from ..models.enums import AltaPor, EstadoVinculo, Regla, TipoAccion, TipoEventoTecnico
from .. import repositorio as repo

BUZON: list[dict[str, str]] = []  # correos simulados: solo en memoria, solo para la demo


class TokenInvalido(LookupError):
    pass


class TokenUsadoOVencido(ValueError):
    pass


class YaEnSuLista(ValueError):
    """P24: ese teléfono ya está en la lista de esta persona (409)."""


class TelefonoEnUso(ValueError):
    """P24 (#74): el teléfono nuevo ya es de otro contacto (409)."""


class TieneCuenta(ValueError):
    """P24 (#74): el principal no cambia el teléfono de un contacto que ya tiene cuenta; lo cambia él (409)."""


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def nuevo_id(db: Session) -> str:
    """P24: «F-» y 8 caracteres al azar. Sin el nombre: si el teléfono ya era de alguien, el identificador que recibe
    quien lo agrega no dice cómo lo registró otra persona (#73)."""
    while True:
        candidato = "F-" + secrets.token_hex(4).upper()
        if db.get(Familiar, candidato) is None:
            return candidato


def por_telefono(db: Session, telefono: str) -> Familiar | None:
    """El teléfono identifica al contacto (pieza 3 del docente)."""
    return db.exec(select(Familiar).where(Familiar.telefono == telefono)).first()


def tiene_cuenta(db: Session, familiar_id: str) -> Cuenta | None:
    return db.exec(select(Cuenta).where(Cuenta.usuario_id == familiar_id)).first()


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
    """Devuelve el familiar y, en modo real (`con_codigo`), su código de invitación para mostrarlo una sola vez.

    P24 (#73): si el teléfono ya es de un contacto, no se crea otro: solo el vínculo, con el parentesco, los apodos y el
    nombre que dio quien lo agrega; el contacto conserva su nombre y su correo. Todo lo demás (código, correo, respuesta)
    es igual exista o no, para no revelar quién usa la app."""
    familiar = por_telefono(db, datos["telefono"])
    anterior = ctx.vinculo_de(familiar.id) if familiar is not None else None
    if anterior is not None and anterior.estado != EstadoVinculo.REVOCADO:
        raise YaEnSuLista()
    if familiar is None:
        familiar = Familiar(
            id=nuevo_id(db), nombre_pila=datos["nombre_pila"], telefono=datos["telefono"], correo=datos["correo"]
        )
        db.add(familiar)
    vinculo = anterior or Vinculo(persona_id=ctx.persona_id, familiar_id=familiar.id, parentesco=datos["parentesco"], fecha_estado=ahora)
    vinculo.parentesco, vinculo.orden, vinculo.estado = datos["parentesco"], None, EstadoVinculo.INVITADO
    vinculo.alta_por, vinculo.fecha_estado = _alta_por(ctx, actor_id), ahora
    vinculo.apodos, vinculo.nombre_dado = list(datos.get("apodos", [])), datos["nombre_pila"]
    db.add(vinculo)
    token = nuevo_codigo() if con_codigo else secrets.token_urlsafe(24)
    horas = leer_json_semilla("config_reglas.json")["contactos"]["token_activacion_horas"]
    db.add(TokenActivacion(
        familiar_id=familiar.id, persona_id=ctx.persona_id, hash_token=_hash(token), expira_en=ahora + timedelta(hours=horas)
    ))
    if not con_codigo:  # el buzón simulado es solo de la demo
        BUZON.append({"familiar_id": familiar.id, "correo": datos["correo"], "token": token,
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
    consulta = select(Vinculo).where(Vinculo.familiar_id == registro.familiar_id, Vinculo.estado == EstadoVinculo.INVITADO)
    if registro.persona_id is not None:  # P24: con un contacto compartido, solo el vínculo de quien lo invitó
        consulta = consulta.where(Vinculo.persona_id == registro.persona_id)
    vinculo = db.exec(consulta).first()
    if vinculo is None:
        raise TokenUsadoOVencido()  # ya lo aceptó en la app, o se revocó
    registro.usado_en = ahora
    vinculo.estado = EstadoVinculo.ACEPTADO  # activó su cuenta, todavía sin acceso (docs/09 §2)
    vinculo.fecha_estado = ahora
    db.add(registro)
    db.add(vinculo)
    db.commit()
    return vinculo


# --- Invitaciones de un contacto que ya tiene cuenta (P24, #73) ----------------------------------------------------


def invitaciones(db: Session, familiar_id: str) -> list[Vinculo]:
    """Los vínculos que lo esperan. En modo real, solo los que llegaron cuando ya tenía cuenta: si alguien abre después
    una cuenta con ese teléfono, no hereda las invitaciones que otros le mandaron antes (para esas, su código). En la
    demo los familiares no tienen cuenta y se aceptan todas."""
    pendientes = db.exec(
        select(Vinculo).where(Vinculo.familiar_id == familiar_id, Vinculo.estado == EstadoVinculo.INVITADO)
    ).all()
    if get_settings().modo != "real":
        return list(pendientes)
    cuenta = tiene_cuenta(db, familiar_id)
    if cuenta is None:
        return []
    return [v for v in pendientes if en_cdmx(v.fecha_estado) >= en_cdmx(cuenta.creada_en)]


def responder_invitacion(db: Session, familiar_id: str, persona_id: str, acepta: bool, ahora: datetime) -> Vinculo:
    """Acepta (queda `aceptado`: la persona todavía lo autoriza, como siempre) o no (queda `revocado`)."""
    vinculo = next((v for v in invitaciones(db, familiar_id) if v.persona_id == persona_id), None)
    if vinculo is None:
        raise LookupError(persona_id)
    vinculo.estado = EstadoVinculo.ACEPTADO if acepta else EstadoVinculo.REVOCADO
    vinculo.fecha_estado = ahora
    db.add(vinculo)
    for registro in db.exec(select(TokenActivacion).where(
        TokenActivacion.familiar_id == familiar_id, TokenActivacion.persona_id == persona_id, TokenActivacion.usado_en.is_(None)
    )).all():
        registro.usado_en = ahora  # su código ya no hace falta
        db.add(registro)
    db.commit()
    return vinculo


def nombre_para_la_persona(familiar: Familiar, vinculo: Vinculo) -> str:
    """Mientras no lo acepta, la persona lo ve con el nombre que se dio al agregarlo (#73)."""
    if vinculo.estado == EstadoVinculo.INVITADO and vinculo.nombre_dado:
        return vinculo.nombre_dado
    return familiar.nombre_pila


# --- Cambio de teléfono (P24, #74) --------------------------------------------------------------------------------


def cambiar_telefono(db: Session, familiar: Familiar, telefono: str, quien: str, ahora: datetime) -> Familiar:
    """Queda un evento en cada persona que lo tiene en su lista: quién lo cambió y cuándo, sin los números."""
    if telefono == familiar.telefono:
        return familiar
    otro = por_telefono(db, telefono)
    if otro is not None:
        raise TelefonoEnUso()
    familiar.telefono = telefono
    db.add(familiar)
    for vinculo in db.exec(select(Vinculo).where(Vinculo.familiar_id == familiar.id)).all():
        if vinculo.estado != EstadoVinculo.REVOCADO and db.get(Persona, vinculo.persona_id) is not None:
            db.add(EventoTecnico(
                persona_id=vinculo.persona_id, fecha=ahora, tipo=TipoEventoTecnico.TELEFONO_DE_CONTACTO,
                motivo=f"{familiar.id} cambió de teléfono ({quien})",
            ))
    db.commit()
    return familiar


def vaciar_buzon() -> None:
    BUZON.clear()

"""Cuentas del modo real (P21, docs/01 §9, docs/03 casos 19 a 24). Solo se registran con MODO=real.

Sin sesión: registrarse (persona mayor o cuidador), entrar, entrar con un código de invitación y consultar la versión
vigente del aviso. Con sesión: quién soy, aceptar el aviso, cerrar sesión y, el familiar principal, cambiar el PIN de
la persona. Los errores son motivos cerrados que la app traduce; nunca regresan el PIN ni la contraseña.
"""

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..domain import clock
from ..domain import cuentas as dc
from ..domain.permisos import Accion
from ..models import Cuenta
from ..servicios import contactos
from ..servicios import cuentas as servicio
from .dependencias import BD, ActorActual, CuentaActual, contexto, exigir, recurso

router = APIRouter(tags=["cuentas (modo real)"])

_PIN = Field(min_length=1, max_length=64)
_CLAVE = Field(min_length=1, max_length=128)


class RegistroPersona(BaseModel):
    nombre: str = Field(min_length=1, max_length=60)
    telefono: str = Field(min_length=1, max_length=30)
    pin: str = _PIN
    aviso_version: str = Field(max_length=60)


class PersonaDelCuidador(BaseModel):
    nombre: str = Field(min_length=1, max_length=60)
    telefono: str = Field(min_length=1, max_length=30)
    pin: str = _PIN


class RegistroCuidador(BaseModel):
    nombre: str = Field(min_length=1, max_length=60)
    telefono: str = Field(min_length=1, max_length=30)
    correo: str = Field(min_length=1, max_length=120)
    contrasena: str = _CLAVE
    parentesco: str = Field(min_length=1, max_length=30)
    persona: PersonaDelCuidador
    aviso_version: str = Field(max_length=60)


class Entrada(BaseModel):
    identificador: str = Field(min_length=1, max_length=120)
    credencial: str = _CLAVE


class Invitacion(BaseModel):
    codigo: str = Field(min_length=1, max_length=20)
    contrasena: str = _CLAVE
    aviso_version: str = Field(max_length=60)


class Aceptacion(BaseModel):
    version: str = Field(max_length=60)


class PinNuevo(BaseModel):
    pin: str = _PIN


def _segundos(espera) -> int:
    return max(1, round(espera.total_seconds())) if espera else 0


def _sesion(db, entrada: servicio.Entrada, **extra: Any) -> dict[str, Any]:
    return {"token": entrada.token, "usuario": _usuario(db, entrada.cuenta), **extra}


def _usuario(db, cuenta: Cuenta) -> dict[str, str]:
    return {"id": cuenta.usuario_id, "rol": cuenta.tipo.value, "etiqueta": servicio.etiqueta(db, cuenta)}


def _errores(funcion):
    """Traduce los errores del servicio a respuestas con un motivo cerrado."""
    try:
        return funcion()
    except dc.DatoInvalido as e:
        raise HTTPException(422, {"motivo": str(e)}) from None
    except servicio.Conflicto as e:
        raise HTTPException(409, {"motivo": str(e)}) from None
    except servicio.EsperaPorIntentos as e:
        raise HTTPException(429, {"motivo": "espera", "espera_s": _segundos(e.espera)}) from None
    except servicio.CredencialIncorrecta as e:
        raise HTTPException(401, {"motivo": "credencial", "espera_s": _segundos(e.espera)}) from None
    except contactos.TokenUsadoOVencido:
        raise HTTPException(410, {"motivo": "codigo"}) from None


@router.get("/cuentas/aviso")
def aviso_vigente() -> dict[str, str]:
    """La versión vigente del aviso de privacidad (el texto vive en la app)."""
    return {"version": dc.AVISO_VERSION}


@router.post("/cuentas/registro/persona", status_code=201)
def registrar_persona(cuerpo: RegistroPersona, db: BD) -> dict[str, Any]:
    entrada = _errores(
        lambda: servicio.registrar_persona(
            db, nombre=cuerpo.nombre, telefono=cuerpo.telefono, pin=cuerpo.pin, aviso_version=cuerpo.aviso_version, ahora=clock.ahora()
        )
    )
    return _sesion(db, entrada)


@router.post("/cuentas/registro/cuidador", status_code=201)
def registrar_cuidador(cuerpo: RegistroCuidador, db: BD) -> dict[str, Any]:
    entrada, persona = _errores(
        lambda: servicio.registrar_cuidador(
            db,
            nombre=cuerpo.nombre,
            telefono=cuerpo.telefono,
            correo=cuerpo.correo,
            contrasena=cuerpo.contrasena,
            parentesco=cuerpo.parentesco,
            persona_nombre=cuerpo.persona.nombre,
            persona_telefono=cuerpo.persona.telefono,
            persona_pin=cuerpo.persona.pin,
            aviso_version=cuerpo.aviso_version,
            ahora=clock.ahora(),
        )
    )
    return _sesion(db, entrada, persona_id=persona.id)


@router.post("/cuentas/entrar")
def entrar(cuerpo: Entrada, db: BD) -> dict[str, Any]:
    entrada = _errores(
        lambda: servicio.entrar(db, identificador=cuerpo.identificador, credencial=cuerpo.credencial, ahora=clock.ahora_real())
    )
    return _sesion(db, entrada, aviso_aceptado=servicio.aviso_aceptado(db, entrada.cuenta.usuario_id))


@router.post("/cuentas/invitacion")
def entrar_con_invitacion(cuerpo: Invitacion, db: BD) -> dict[str, Any]:
    entrada = _errores(
        lambda: servicio.activar_invitacion(
            db, codigo=cuerpo.codigo, contrasena=cuerpo.contrasena, aviso_version=cuerpo.aviso_version, ahora=clock.ahora()
        )
    )
    return _sesion(db, entrada)


@router.get("/cuentas/yo")
def yo(sesion: CuentaActual, db: BD) -> dict[str, Any]:
    cuenta, _ = sesion
    return {"usuario": _usuario(db, cuenta), "aviso_aceptado": servicio.aviso_aceptado(db, cuenta.usuario_id), "aviso_version": dc.AVISO_VERSION}


@router.post("/cuentas/aviso")
def aceptar_aviso(cuerpo: Aceptacion, sesion: CuentaActual, db: BD) -> dict[str, Any]:
    cuenta, _ = sesion
    _errores(lambda: servicio.aceptar_aviso(db, cuenta.usuario_id, cuerpo.version, clock.ahora()))
    return {"aviso_aceptado": True}


@router.post("/cuentas/salir", status_code=204)
def salir(sesion: CuentaActual, db: BD) -> None:
    servicio.cerrar_sesion(db, sesion[1], clock.ahora_real())


@router.put("/personas/{persona_id}/pin")
def cambiar_pin(persona_id: str, cuerpo: PinNuevo, actor: ActorActual, db: BD) -> dict[str, Any]:
    """El familiar principal le pone un PIN nuevo a la persona (docs/03 caso 22). Queda quién y cuándo."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.CAMBIAR_PIN, recurso(ctx), "Solo el familiar principal puede cambiar el PIN.")
    try:
        cuenta = _errores(lambda: servicio.cambiar_pin(db, persona_id=persona_id, pin=cuerpo.pin, familiar_id=actor.id, ahora=clock.ahora()))
    except LookupError:
        raise HTTPException(404, {"motivo": "sin_cuenta"}) from None
    return {"persona_id": persona_id, "pin_cambiado_en": cuenta.pin_cambiado_en.isoformat()}

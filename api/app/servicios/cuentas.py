"""Cuentas del modo real (P21, docs/01 §9, docs/03 casos 19 a 24): registro de la persona mayor o de un cuidador,
entrar, sesiones, aviso de privacidad, códigos de invitación y cambio de PIN por el familiar principal.

En la base solo van hashes: del PIN, de la contraseña, del token de sesión y del código de invitación. Los mensajes de
error son motivos cerrados (la app los traduce) y nunca dicen si un teléfono o un correo tienen cuenta.
"""

import re
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlmodel import Session, select

from ..domain import cuentas as dc
from ..domain.clave_admin import BloqueoIntentos
from ..domain.telefono import normalizar_telefono
from ..models import AceptacionAviso, Coordinador, Cuenta, Familiar, Persona, SesionApp, TokenActivacion, Vinculo
from ..models.enums import AltaPor, EstadoVinculo, TipoCuenta
from . import contactos

ALCALDIA_DEL_PILOTO = "Coyoacán"
_NOMBRE = re.compile(r"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{1,40}$")
_USO_SIN_GUARDAR = timedelta(hours=1)  # `ultimo_uso` se actualiza a lo más cada hora (menos escrituras)


class Conflicto(Exception):
    """El teléfono o el correo ya tienen cuenta (409). `str(e)` es el motivo."""


class CredencialIncorrecta(Exception):
    """Teléfono/correo o PIN/contraseña equivocados, sin decir cuál (401)."""

    def __init__(self, espera: timedelta | None = None):
        self.espera = espera


class EsperaPorIntentos(Exception):
    def __init__(self, espera: timedelta):
        self.espera = espera


@dataclass
class Entrada:
    cuenta: Cuenta
    token: str


# Fallos con teléfonos o correos sin cuenta: en memoria, con la misma escala que las cuentas, para que el bloqueo no
# revele si una cuenta existe (docs/03 caso 23).
_fallos_sin_cuenta: dict[str, tuple[int, datetime | None]] = {}
_MAX_SIN_CUENTA = 10_000  # tope de memoria: se vacía al llenarse (revisión de seguridad de P21)
# Códigos de invitación equivocados, para todo el proceso: 10 seguidos obligan a esperar (los códigos son de ≈40 bits).
bloqueo_codigos = BloqueoIntentos(esperas_min=(1, 5, 15), por_bloque=10)


def reiniciar() -> None:
    """Para las pruebas."""
    global bloqueo_codigos
    _fallos_sin_cuenta.clear()
    bloqueo_codigos = BloqueoIntentos(esperas_min=(1, 5, 15), por_bloque=10)


# --- Validación ---------------------------------------------------------------------------------------------------


def _nombre(texto: str) -> str:
    limpio = " ".join(texto.split())
    if not _NOMBRE.fullmatch(limpio):
        raise dc.DatoInvalido("nombre")
    return limpio


def _telefono(texto: str) -> str:
    try:
        return normalizar_telefono(texto)
    except ValueError:
        raise dc.DatoInvalido("telefono") from None


def _aviso(version: str) -> None:
    if version != dc.AVISO_VERSION:
        raise dc.DatoInvalido("aviso_version")


def _identificador_libre(db: Session, identificador: str, motivo: str) -> None:
    if db.exec(select(Cuenta).where(Cuenta.identificador == identificador)).first() is not None:
        raise Conflicto(motivo)


def _nuevo_id_persona(db: Session) -> str:
    numeros = [int(p.id[2:]) for p in db.exec(select(Persona)).all() if re.fullmatch(r"P-\d+", p.id)]
    return f"P-{(max(numeros, default=1000) + 1):04d}"


# --- Registro -----------------------------------------------------------------------------------------------------


def _crear_persona(db: Session, nombre: str, telefono: str) -> Persona:
    persona = Persona(
        id=_nuevo_id_persona(db), alias=nombre, nombre_pila=nombre, edad=None, alcaldia=ALCALDIA_DEL_PILOTO, telefono=telefono
    )
    db.add(persona)
    return persona


def registrar_persona(db: Session, *, nombre: str, telefono: str, pin: str, aviso_version: str, ahora: datetime) -> Entrada:
    """La persona mayor se registra sola (docs/01 §9, registro 1). Acepta el aviso al registrarse."""
    nombre, telefono, pin = _nombre(nombre), _telefono(telefono), dc.validar_pin(pin)
    _aviso(aviso_version)
    _identificador_libre(db, telefono, "telefono_en_uso")
    persona = _crear_persona(db, nombre, telefono)
    cuenta = Cuenta(
        usuario_id=persona.id,
        tipo=TipoCuenta.PERSONA_MAYOR,
        identificador=telefono,
        hash_credencial=dc.hash_credencial(pin),
        creada_en=ahora,
        creada_por=persona.id,
    )
    db.add(cuenta)
    db.add(AceptacionAviso(usuario_id=persona.id, version=aviso_version, fecha=ahora))
    db.flush()
    return Entrada(cuenta, crear_sesion(db, cuenta, ahora))


def registrar_cuidador(
    db: Session,
    *,
    nombre: str,
    telefono: str,
    correo: str,
    contrasena: str,
    parentesco: str,
    persona_nombre: str,
    persona_telefono: str,
    persona_pin: str,
    aviso_version: str,
    ahora: datetime,
) -> tuple[Entrada, Persona]:
    """Un familiar o cuidador registra a la persona (docs/01 §9, registro 2). Queda con vínculo `aceptado`, sin
    acceso: la persona acepta el aviso y lo autoriza en su primera entrada (reglas 2 y 5c)."""
    nombre, telefono = _nombre(nombre), _telefono(telefono)
    correo, contrasena = dc.normalizar_correo(correo), dc.validar_contrasena(contrasena)
    persona_nombre, persona_telefono = _nombre(persona_nombre), _telefono(persona_telefono)
    persona_pin = dc.validar_pin(persona_pin)
    parentesco = " ".join(parentesco.split())
    if not 1 <= len(parentesco) <= 30:
        raise dc.DatoInvalido("parentesco")
    _aviso(aviso_version)
    _identificador_libre(db, correo, "correo_en_uso")
    _identificador_libre(db, persona_telefono, "telefono_en_uso")

    familiar = Familiar(id=contactos.nuevo_id(db, nombre), nombre_pila=nombre, telefono=telefono, correo=correo, apodos=[])
    db.add(familiar)
    persona = _crear_persona(db, persona_nombre, persona_telefono)
    db.flush()
    db.add(
        Cuenta(
            usuario_id=persona.id,
            tipo=TipoCuenta.PERSONA_MAYOR,
            identificador=persona_telefono,
            hash_credencial=dc.hash_credencial(persona_pin),
            creada_en=ahora,
            creada_por=familiar.id,
            correo_recuperacion=correo,
        )
    )
    db.add(
        Vinculo(
            persona_id=persona.id,
            familiar_id=familiar.id,
            parentesco=parentesco,
            orden=None,
            estado=EstadoVinculo.ACEPTADO,
            alta_por=AltaPor.CUIDADOR,
            fecha_estado=ahora,
        )
    )
    cuenta = Cuenta(
        usuario_id=familiar.id,
        tipo=TipoCuenta.FAMILIAR,
        identificador=correo,
        hash_credencial=dc.hash_credencial(contrasena),
        creada_en=ahora,
        creada_por=familiar.id,
    )
    db.add(cuenta)
    db.add(AceptacionAviso(usuario_id=familiar.id, version=aviso_version, fecha=ahora))
    db.flush()
    return Entrada(cuenta, crear_sesion(db, cuenta, ahora)), persona


def activar_invitacion(db: Session, *, codigo: str, contrasena: str, aviso_version: str, ahora: datetime) -> Entrada:
    """Un familiar agregado entra con su código de invitación y crea su contraseña (docs/09 §2 en modo real)."""
    espera = bloqueo_codigos.espera_restante()
    if espera > 0:
        raise EsperaPorIntentos(timedelta(seconds=espera))
    contrasena = dc.validar_contrasena(contrasena)
    _aviso(aviso_version)
    codigo = dc.normalizar_codigo(codigo)
    registro = db.exec(select(TokenActivacion).where(TokenActivacion.hash_token == dc.hash_token(codigo))).first()
    familiar = db.get(Familiar, registro.familiar_id) if registro is not None else None
    if familiar is None or registro.usado_en is not None or registro.expira_en <= ahora:
        bloqueo_codigos.fallo()
        raise contactos.TokenUsadoOVencido()
    correo = dc.normalizar_correo(familiar.correo or "")
    _identificador_libre(db, correo, "correo_en_uso")
    bloqueo_codigos.acierto()
    contactos.activar(db, codigo, ahora)
    cuenta = Cuenta(
        usuario_id=familiar.id,
        tipo=TipoCuenta.FAMILIAR,
        identificador=correo,
        hash_credencial=dc.hash_credencial(contrasena),
        creada_en=ahora,
        creada_por=familiar.id,
    )
    db.add(cuenta)
    db.add(AceptacionAviso(usuario_id=familiar.id, version=aviso_version, fecha=ahora))
    db.flush()
    return Entrada(cuenta, crear_sesion(db, cuenta, ahora))


def crear_coordinacion(db: Session, *, coordinador_id: str, nombre: str, horario: str, correo: str, contrasena: str, ahora: datetime) -> Cuenta:
    """Para `scripts/crear_coordinacion.py`: Coordinación no se registra en la app."""
    correo, contrasena = dc.normalizar_correo(correo), dc.validar_contrasena(contrasena)
    _identificador_libre(db, correo, "correo_en_uso")
    if db.get(Coordinador, coordinador_id) is None:
        db.add(Coordinador(id=coordinador_id, nombre=nombre, horario_cobertura=horario))
    cuenta = Cuenta(
        usuario_id=coordinador_id,
        tipo=TipoCuenta.COORDINACION,
        identificador=correo,
        hash_credencial=dc.hash_credencial(contrasena),
        creada_en=ahora,
        creada_por="equipo",
    )
    db.add(cuenta)
    db.commit()
    return cuenta


# --- Entrar y sesiones --------------------------------------------------------------------------------------------


def _identificador(escrito: str) -> str | None:
    """Teléfono (persona mayor) o correo (los demás), como se guardó. None si no tiene forma de ninguno."""
    if "@" in escrito:
        return escrito.strip().lower()
    try:
        return normalizar_telefono(escrito)
    except ValueError:
        return None


def entrar(db: Session, *, identificador: str, credencial: str, ahora: datetime) -> Entrada:
    """Tres fallos seguidos → 5 min de espera, luego 10 min y después 1 h (docs/03 caso 23). Igual con o sin cuenta."""
    clave = _identificador(identificador) or identificador.strip().lower()
    cuenta = db.exec(select(Cuenta).where(Cuenta.identificador == clave)).first()
    if cuenta is None:
        fallos, hasta = _fallos_sin_cuenta.get(clave, (0, None))
        if (espera := dc.bloqueada(hasta, ahora)) is not None:
            raise EsperaPorIntentos(espera)
        dc.credencial_correcta(credencial, dc.HASH_SEÑUELO)  # tarda lo mismo que con cuenta
        fallos += 1
        nueva = dc.espera_tras_fallo(fallos)
        if len(_fallos_sin_cuenta) >= _MAX_SIN_CUENTA:
            _fallos_sin_cuenta.clear()
        _fallos_sin_cuenta[clave] = (fallos, ahora + nueva if nueva else None)
        raise CredencialIncorrecta(nueva)
    if (espera := dc.bloqueada(cuenta.bloqueada_hasta, ahora)) is not None:
        raise EsperaPorIntentos(espera)
    if not dc.credencial_correcta(credencial, cuenta.hash_credencial):
        cuenta.intentos_fallidos += 1
        nueva = dc.espera_tras_fallo(cuenta.intentos_fallidos)
        cuenta.bloqueada_hasta = ahora + nueva if nueva else None
        db.add(cuenta)
        db.commit()
        raise CredencialIncorrecta(nueva)
    cuenta.intentos_fallidos, cuenta.bloqueada_hasta = 0, None
    db.add(cuenta)
    return Entrada(cuenta, crear_sesion(db, cuenta, ahora))


def crear_sesion(db: Session, cuenta: Cuenta, ahora: datetime) -> str:
    token = dc.nuevo_token()
    db.add(SesionApp(cuenta_id=cuenta.id, hash_token=dc.hash_token(token), creada_en=ahora, ultimo_uso=ahora))
    db.commit()
    return token


def sesion_de(db: Session, token: str, ahora: datetime) -> tuple[Cuenta, SesionApp] | None:
    sesion = db.exec(select(SesionApp).where(SesionApp.hash_token == dc.hash_token(token))).first()
    if sesion is None or sesion.revocada_en is not None:
        return None
    cuenta = db.get(Cuenta, sesion.cuenta_id)
    if cuenta is None:
        return None
    if ahora - sesion.ultimo_uso > _USO_SIN_GUARDAR:
        sesion.ultimo_uso = ahora
        db.add(sesion)
        db.commit()
    return cuenta, sesion


def cerrar_sesion(db: Session, sesion: SesionApp, ahora: datetime) -> None:
    sesion.revocada_en = ahora
    db.add(sesion)
    db.commit()


# --- Aviso de privacidad ------------------------------------------------------------------------------------------


def aviso_aceptado(db: Session, usuario_id: str) -> bool:
    return (
        db.exec(
            select(AceptacionAviso).where(AceptacionAviso.usuario_id == usuario_id, AceptacionAviso.version == dc.AVISO_VERSION)
        ).first()
        is not None
    )


def aceptar_aviso(db: Session, usuario_id: str, version: str, ahora: datetime) -> None:
    _aviso(version)
    if not aviso_aceptado(db, usuario_id):
        db.add(AceptacionAviso(usuario_id=usuario_id, version=version, fecha=ahora))
        db.commit()


# --- Quién es y quién registró a quién ----------------------------------------------------------------------------


def cuenta_de(db: Session, usuario_id: str) -> Cuenta | None:
    return db.exec(select(Cuenta).where(Cuenta.usuario_id == usuario_id)).first()


def registrada_por(db: Session, persona_id: str) -> str | None:
    cuenta = cuenta_de(db, persona_id)
    return cuenta.creada_por if cuenta is not None else None


def etiqueta(db: Session, cuenta: Cuenta) -> str:
    if cuenta.tipo == TipoCuenta.PERSONA_MAYOR:
        persona = db.get(Persona, cuenta.usuario_id)
        return persona.nombre_pila if persona else cuenta.usuario_id
    if cuenta.tipo == TipoCuenta.FAMILIAR:
        familiar = db.get(Familiar, cuenta.usuario_id)
        return familiar.nombre_pila if familiar else cuenta.usuario_id
    coordinador = db.get(Coordinador, cuenta.usuario_id)
    return coordinador.nombre if coordinador else cuenta.usuario_id


# --- PIN olvidado (P21: lo cambia el familiar principal) -----------------------------------------------------------


def cambiar_pin(db: Session, *, persona_id: str, pin: str, familiar_id: str, ahora: datetime) -> Cuenta:
    """Queda quién y cuándo; Cochi se lo dice a la persona en su siguiente plática (docs/03 caso 22). Sus sesiones
    abiertas siguen: el PIN nuevo sirve para entrar en un teléfono donde cerró sesión."""
    cuenta = cuenta_de(db, persona_id)
    if cuenta is None:
        raise LookupError(persona_id)
    cuenta.hash_credencial = dc.hash_credencial(dc.validar_pin(pin))
    cuenta.pin_cambiado_por, cuenta.pin_cambiado_en, cuenta.pin_cambio_avisado = familiar_id, ahora, False
    cuenta.intentos_fallidos, cuenta.bloqueada_hasta = 0, None
    db.add(cuenta)
    db.commit()
    return cuenta


def pin_por_avisar(db: Session, persona_id: str) -> Cuenta | None:
    cuenta = cuenta_de(db, persona_id)
    if cuenta is None or cuenta.pin_cambiado_por is None or cuenta.pin_cambio_avisado:
        return None
    return cuenta

"""Cuentas del modo real (P21, docs/01 §9 y docs/02 «Cuentas»). Un usuario por persona. Nunca se guarda un PIN, una
contraseña ni un token en claro: solo sus hashes."""

from datetime import datetime

from sqlmodel import Field, SQLModel

from .columnas import campo_enum
from .enums import TipoCuenta


class Cuenta(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    usuario_id: str = Field(index=True, unique=True)  # P-…, F-… o C-…
    tipo: TipoCuenta = campo_enum(TipoCuenta)
    identificador: str = Field(index=True, unique=True)  # persona: su teléfono «5512345678»; los demás: su correo
    hash_credencial: str  # PIN de 8 dígitos o contraseña, con scrypt
    creada_en: datetime
    creada_por: str  # usuario que hizo el registro (la persona misma o el cuidador)
    correo_recuperacion: str | None = None  # persona registrada por un cuidador: el correo de él (P23)
    intentos_fallidos: int = 0
    bloqueada_hasta: datetime | None = None
    pin_cambiado_por: str | None = None  # familiar principal que le puso un PIN nuevo
    pin_cambiado_en: datetime | None = None
    pin_cambio_avisado: bool = False  # Cochi ya se lo dijo a la persona


class SesionApp(SQLModel, table=True):
    """Sesión de la app: dura hasta «Cerrar sesión» o hasta que se revoca. La app guarda el token cifrado en el
    teléfono; aquí solo su hash."""

    id: int | None = Field(default=None, primary_key=True)
    cuenta_id: int = Field(foreign_key="cuenta.id", index=True)
    hash_token: str = Field(index=True, unique=True)
    creada_en: datetime
    ultimo_uso: datetime
    revocada_en: datetime | None = None


class AceptacionAviso(SQLModel, table=True):
    """Una fila por versión aceptada del aviso de privacidad."""

    id: int | None = Field(default=None, primary_key=True)
    usuario_id: str = Field(index=True)
    version: str
    fecha: datetime

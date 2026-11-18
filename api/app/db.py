"""Conexión a la base de datos."""

from collections.abc import Iterator

from sqlalchemy import Engine, event
from sqlmodel import Session, SQLModel, create_engine

from . import models  # noqa: F401  (registra todas las tablas)
from .config import get_settings

_url = get_settings().database_url
_connect_args = {"check_same_thread": False} if _url.startswith("sqlite") else {}

engine = create_engine(_url, connect_args=_connect_args)


@event.listens_for(Engine, "connect")
def _activar_llaves_foraneas(conexion_dbapi, _registro) -> None:
    """SQLite no valida llaves foráneas si no se le pide."""
    if type(conexion_dbapi).__module__.startswith("sqlite3"):
        cursor = conexion_dbapi.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


def crear_tablas(motor: Engine = engine) -> None:
    SQLModel.metadata.create_all(motor)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session

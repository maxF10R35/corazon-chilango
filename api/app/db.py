"""Conexión a la base de datos."""

from collections.abc import Iterator

from sqlalchemy import Engine, event, inspect, text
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


# Columnas agregadas después de que una base ya existía (no hay herramienta de migraciones en el prototipo): se
# agregan al arrancar, sin borrar datos. P19: medicamentos propuestos por el familiar.
COLUMNAS_NUEVAS = (
    ("medicamento", "estado", "VARCHAR(40) NOT NULL DEFAULT 'activo'"),
    ("medicamento", "propuesto_por", "VARCHAR"),
    ("medicamento", "fecha_estado", "DATETIME"),
)


def migrar(motor: Engine) -> list[str]:
    """Agrega las columnas que falten en tablas existentes. Devuelve las que agregó."""
    inspector = inspect(motor)
    tablas = set(inspector.get_table_names())
    agregadas = []
    with motor.begin() as conexion:
        for tabla, columna, ddl in COLUMNAS_NUEVAS:
            if tabla in tablas and columna not in {c["name"] for c in inspector.get_columns(tabla)}:
                conexion.execute(text(f'ALTER TABLE "{tabla}" ADD COLUMN "{columna}" {ddl}'))
                agregadas.append(f"{tabla}.{columna}")
    return agregadas


def crear_tablas(motor: Engine = engine) -> None:
    SQLModel.metadata.create_all(motor)
    migrar(motor)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session

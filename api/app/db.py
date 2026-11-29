"""Conexión a la base de datos."""

from collections.abc import Iterator

from sqlalchemy import Engine, event, inspect, text
from sqlmodel import Session, SQLModel, create_engine

from . import models  # noqa: F401  (registra todas las tablas)
from .config import get_settings
from .domain.telefono import sin_lada_internacional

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
# agregan al arrancar, sin borrar datos. P19: medicamentos propuestos por el familiar. P23: avisos push ya mandados.
COLUMNAS_NUEVAS = (
    ("medicamento", "estado", "VARCHAR(40) NOT NULL DEFAULT 'activo'"),
    ("medicamento", "propuesto_por", "VARCHAR"),
    ("medicamento", "fecha_estado", "DATETIME"),
    ("alerta", "avisados_push", "JSON NOT NULL DEFAULT '[]'"),  # P23
)


# P22 (#57): los teléfonos se guardan con 10 dígitos, sin «+52»; las bases anteriores se convierten al arrancar.
TELEFONOS = (("persona", "id", "telefono"), ("familiar", "id", "telefono"), ("cuenta", "id", "identificador"))


def migrar(motor: Engine) -> list[str]:
    """Agrega las columnas que falten en tablas existentes y convierte los teléfonos guardados con «+52». Devuelve las
    columnas que agregó."""
    inspector = inspect(motor)
    tablas = set(inspector.get_table_names())
    agregadas = []
    with motor.begin() as conexion:
        for tabla, columna, ddl in COLUMNAS_NUEVAS:
            if tabla in tablas and columna not in {c["name"] for c in inspector.get_columns(tabla)}:
                conexion.execute(text(f'ALTER TABLE "{tabla}" ADD COLUMN "{columna}" {ddl}'))
                agregadas.append(f"{tabla}.{columna}")
        for tabla, llave, columna in TELEFONOS:
            if tabla not in tablas:
                continue
            filas = conexion.execute(text(f'SELECT "{llave}", "{columna}" FROM "{tabla}" WHERE "{columna}" LIKE :p'), {"p": "+52%"})
            for llave_valor, valor in filas.fetchall():
                conexion.execute(
                    text(f'UPDATE "{tabla}" SET "{columna}" = :v WHERE "{llave}" = :k'),
                    {"v": sin_lada_internacional(valor), "k": llave_valor},
                )
    return agregadas


def crear_tablas(motor: Engine = engine) -> None:
    SQLModel.metadata.create_all(motor)
    migrar(motor)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session

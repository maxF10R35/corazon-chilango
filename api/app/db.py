"""Conexión a la base de datos."""

import json
import logging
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
    ("vinculo", "apodos", "JSON NOT NULL DEFAULT '[]'"),  # P24: contacto único
    ("vinculo", "nombre_dado", "VARCHAR"),
    ("tokenactivacion", "persona_id", "VARCHAR"),
)
INDICE_TELEFONO = "ux_familiar_telefono"
registro = logging.getLogger("corazon.db")


# P22 (#57): los teléfonos se guardan con 10 dígitos, sin «+52»; las bases anteriores se convierten al arrancar.
TELEFONOS = (("persona", "id", "telefono"), ("familiar", "id", "telefono"), ("cuenta", "id", "identificador"))


def migrar(motor: Engine) -> list[str]:
    """Agrega las columnas que falten en tablas existentes, convierte los teléfonos guardados con «+52», pasa los apodos
    del familiar a sus vínculos y hace único el teléfono del familiar (P24). Devuelve lo que cambió o lo que no pudo."""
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
        if "familiar" in tablas:
            # Con la misma conexión: un inspector del motor tomaría prestada la conexión y, al devolverla, desharía lo
            # anterior (con una sola conexión, como en las pruebas en memoria).
            agregadas += _contacto_unico(conexion, {c["name"] for c in inspect(conexion).get_columns("familiar")})
    return agregadas


def _contacto_unico(conexion, columnas_familiar: set[str]) -> list[str]:
    """P24 (pieza 3): los apodos pasan del familiar a cada uno de sus vínculos y el teléfono queda único. Si la base ya
    trae teléfonos repetidos, no se fusiona nada: se reporta (sin los números) y el teléfono queda sin índice único."""
    cambios = []
    if "apodos" in columnas_familiar:
        for familiar_id, apodos in conexion.execute(text("SELECT id, apodos FROM familiar")).fetchall():
            lista = json.loads(apodos) if isinstance(apodos, str) else (apodos or [])
            if lista:
                conexion.execute(
                    text("UPDATE vinculo SET apodos = :a WHERE familiar_id = :f AND apodos = '[]'"),
                    {"a": json.dumps(lista, ensure_ascii=False), "f": familiar_id},
                )
        conexion.execute(text('ALTER TABLE familiar DROP COLUMN apodos'))
        cambios.append("familiar.apodos → vinculo.apodos")
    indices = {i["name"] for i in inspect(conexion).get_indexes("familiar")}
    if INDICE_TELEFONO not in indices:
        repetidos = conexion.execute(
            text("SELECT COUNT(*) FROM (SELECT telefono FROM familiar GROUP BY telefono HAVING COUNT(*) > 1)")
        ).scalar()
        if repetidos:
            aviso = f"Hay {repetidos} teléfonos repetidos entre familiares: no se fusionan solos y el teléfono queda sin índice único"
            registro.warning(aviso)
            cambios.append(aviso)
        else:
            conexion.execute(text(f"CREATE UNIQUE INDEX {INDICE_TELEFONO} ON familiar (telefono)"))
            cambios.append(f"índice único {INDICE_TELEFONO}")
    return cambios


def crear_tablas(motor: Engine = engine) -> None:
    SQLModel.metadata.create_all(motor)
    migrar(motor)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session

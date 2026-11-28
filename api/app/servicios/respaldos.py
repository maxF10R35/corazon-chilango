"""Respaldo diario de la base en modo real (P21, docs/01 §9): una copia de SQLite al día y se conservan las últimas
⚙ 7. Fuera de git (`api/respaldos/`). El cifrado de los respaldos y PostgreSQL llegan con la nube (docs/06 §C.2)."""

import sqlite3
from datetime import datetime
from pathlib import Path

PREFIJO = "respaldo-"


def respaldar(database_url: str, carpeta: str | Path, ahora: datetime, conservar: int = 7) -> Path | None:
    """Copia la base con la API de respaldo de SQLite (segura aunque la API esté escribiendo). Una por día: si ya
    hay una de hoy, no hace nada. Devuelve la copia nueva, o None si no hizo nada (base que no es SQLite o en memoria)."""
    if not database_url.startswith("sqlite:///") or database_url.endswith(":memory:"):
        return None
    origen = Path(database_url.removeprefix("sqlite:///"))
    if not origen.exists():
        return None
    carpeta = Path(carpeta)
    carpeta.mkdir(parents=True, exist_ok=True)
    destino = carpeta / f"{PREFIJO}{ahora:%Y-%m-%d}.db"
    if destino.exists():
        return None
    with sqlite3.connect(origen) as fuente, sqlite3.connect(destino) as copia:
        fuente.backup(copia)
    for viejo in sorted(carpeta.glob(f"{PREFIJO}*.db"))[:-conservar]:
        viejo.unlink()
    return destino

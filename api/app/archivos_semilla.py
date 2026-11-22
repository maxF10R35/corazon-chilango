"""Lectura de los JSON de data/seed/ (ruta en SEED_DIR)."""

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from .config import get_settings


@lru_cache
def leer_json_semilla(nombre: str) -> dict[str, Any]:
    ruta = Path(get_settings().seed_dir) / nombre
    with ruta.open(encoding="utf-8") as archivo:
        return json.load(archivo)


def sin_claves_privadas(registro: dict[str, Any]) -> dict[str, Any]:
    """Quita las claves de comentario que empiezan con "_" (p. ej. "_nota")."""
    return {clave: valor for clave, valor in registro.items() if not clave.startswith("_")}


@lru_cache
def leer_json_eval(nombre: str) -> dict[str, Any]:
    """Conjunto de evaluación en data/eval/ (junto a data/seed/)."""
    ruta = Path(get_settings().seed_dir).parent / "eval" / nombre
    with ruta.open(encoding="utf-8") as archivo:
        return json.load(archivo)

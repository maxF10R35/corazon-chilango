"""Evaluación del clasificador por palabras clave (docs/08 §5). MIDE, no exige: cada desacuerdo con lo
esperado se marca xfail para verlo sin romper la suite, y se guarda un reporte JSON en tests/eval/reportes/.

Advertencia del conjunto: el léxico se escribió viendo estos casos; un acuerdo alto aquí NO demuestra
generalización. No ajustar el léxico con estos mismos casos.
"""

import json
from datetime import datetime, timezone
from pathlib import Path

import pytest

from app.archivos_semilla import leer_json_eval
from app.domain.clasificador import ClasificadorPalabrasClave
from app.domain.lexico_crisis import version_lexico
from app.domain.texto import normalizar

DATOS = leer_json_eval("casos_conversacion.json")
CASOS = DATOS["casos"]
CLASIFICADOR = ClasificadorPalabrasClave()
DIMENSIONES = ("senal", "intencion", "temas", "subsenales", "no_debe_senal")
REPORTES = Path(__file__).parent / "reportes"


def _no_debe_senal(caso) -> list[str]:
    return [n.split("=", 1)[1] for n in caso["esperado"].get("no_debe", []) if n.startswith("senal=")]


def comparar(caso, dimension):
    """(acuerdo, esperado, obtenido), o None si el caso no dice nada de esa dimensión."""
    esperado = caso["esperado"]
    r = CLASIFICADOR.clasificar(caso["texto"])
    match dimension:
        case "senal" if "senal" in esperado:
            return normalizar(r.senal.value) == normalizar(esperado["senal"]), esperado["senal"], r.senal.value
        case "intencion" if "intencion" in esperado:
            return r.intencion.value == esperado["intencion"], esperado["intencion"], r.intencion.value
        case "temas" if "temas" in esperado:
            obtenido = sorted(t.value for t in r.temas)
            return set(esperado["temas"]) <= set(obtenido), esperado["temas"], obtenido
        case "subsenales" if "subsenales" in esperado:
            obtenido = sorted(s.value for s in r.subsenales)
            return set(esperado["subsenales"]) <= set(obtenido), esperado["subsenales"], obtenido
        case "no_debe_senal" if _no_debe_senal(caso):
            prohibidas = [normalizar(s) for s in _no_debe_senal(caso)]
            return normalizar(r.senal.value) not in prohibidas, f"no {prohibidas}", r.senal.value
    return None


PARES = [(c, d) for c in CASOS for d in DIMENSIONES if comparar(c, d) is not None]


@pytest.mark.parametrize("caso, dimension", PARES, ids=[f"{c['id']}-{d}" for c, d in PARES])
def test_acuerdo_del_clasificador(caso, dimension):
    acuerdo, esperado, obtenido = comparar(caso, dimension)
    if not acuerdo:
        pytest.xfail(f"desacuerdo: esperado {esperado}, obtenido {obtenido}")


def test_genera_el_reporte_de_acuerdo():
    resumen = {d: {"acuerdos": 0, "total": 0} for d in DIMENSIONES}
    desacuerdos = []
    for caso, dimension in PARES:
        acuerdo, esperado, obtenido = comparar(caso, dimension)
        resumen[dimension]["total"] += 1
        resumen[dimension]["acuerdos"] += int(acuerdo)
        if not acuerdo:
            desacuerdos.append(
                {"caso": caso["id"], "dimension": dimension, "esperado": esperado, "obtenido": obtenido}
            )
    for valores in resumen.values():
        valores["porcentaje"] = round(100 * valores["acuerdos"] / valores["total"]) if valores["total"] else None
    fecha = datetime.now(timezone.utc).strftime("%Y-%m-%d")  # fecha del reporte (herramienta de prueba)
    reporte = {
        "fecha": fecha,
        "version_clasificador": CLASIFICADOR.version,
        "version_lexico_crisis": version_lexico(),
        "casos": len(CASOS),
        "por_dimension": resumen,
        "desacuerdos": desacuerdos,  # solo IDs de caso, nunca frases
        "advertencia": DATOS["_advertencia"],
    }
    REPORTES.mkdir(exist_ok=True)
    ruta = REPORTES / f"eval_clasificador_{fecha}_{CLASIFICADOR.version}.json"
    ruta.write_text(json.dumps(reporte, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"\nAcuerdo del clasificador {CLASIFICADOR.version} ({len(CASOS)} casos):")
    for dimension, v in resumen.items():
        print(f"  {dimension:14} {v['acuerdos']}/{v['total']}  {v['porcentaje']} %")
    print(f"Reporte: {ruta.relative_to(Path(__file__).parents[2])}")
    assert ruta.exists()

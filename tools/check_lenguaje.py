#!/usr/bin/env python3
"""Revisa que los textos visibles no usen lenguaje prohibido (docs/04_pantallas_y_lenguaje.md).

Uso:
    python tools/check_lenguaje.py app/src            # revisa una carpeta
    python tools/check_lenguaje.py app/src api/app    # varias rutas

- En archivos de código (.ts, .tsx, .js, .jsx, .py) revisa solo cadenas de texto y texto JSX.
- En .json, .md y .html revisa todo el contenido.
- Sale con código 1 si encuentra errores (útil para pre-commit o CI); las advertencias no bloquean.
"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
REGLAS = json.loads((RAIZ / "lenguaje_prohibido.json").read_text(encoding="utf-8"))

EXT_CODIGO = {".ts", ".tsx", ".js", ".jsx", ".py"}
EXT_TEXTO = {".json", ".md", ".html"}
IGNORAR_DIRS = {"node_modules", ".expo", ".venv", "__pycache__", "dist", "build", ".git"}

RE_CADENA = re.compile(r"""(['"`])((?:\\.|(?!\1).)*)\1""")
RE_JSX_TEXTO = re.compile(r">([^<>{}\n]*[A-Za-zÁÉÍÓÚáéíóúñÑ][^<>{}\n]*)<")


def normalizar(texto: str) -> str:
    texto = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in texto if unicodedata.category(c) != "Mn")


def patron(termino: str) -> re.Pattern[str]:
    t = re.escape(normalizar(termino))
    antes = r"(?<!\d)" if termino[:1].isdigit() else ""
    despues = r"(?!\d)" if termino[-1:].isdigit() else ""
    return re.compile(f"{antes}{t}{despues}")


REGLAS_COMPILADAS = {
    nivel: [(r, patron(r["termino"])) for r in REGLAS.get(nivel, [])]
    for nivel in ("errores", "advertencias")
}


def fragmentos(ruta: Path, contenido: str):
    """Devuelve (num_linea, texto) a revisar."""
    for num, linea in enumerate(contenido.splitlines(), start=1):
        if ruta.suffix in EXT_CODIGO:
            limpio = linea.strip()
            if limpio.startswith(("//", "#", "*", "import ", "from ")):
                continue
            partes = [m.group(2) for m in RE_CADENA.finditer(linea)]
            partes += [m.group(1) for m in RE_JSX_TEXTO.finditer(linea)]
            for p in partes:
                yield num, p
        else:
            yield num, linea


def revisar_archivo(ruta: Path):
    hallazgos = []
    try:
        contenido = ruta.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        return hallazgos
    for num, texto in fragmentos(ruta, contenido):
        texto_n = normalizar(texto)
        for nivel, reglas in REGLAS_COMPILADAS.items():
            for regla, rx in reglas:
                if not rx.search(texto_n):
                    continue
                permitidos = [normalizar(p) for p in regla.get("permitido_en", [])]
                if permitidos and any(p in texto_n for p in permitidos):
                    continue
                hallazgos.append((nivel, ruta, num, regla["termino"], regla["motivo"], texto.strip()[:90]))
    return hallazgos


def main(rutas: list[str]) -> int:
    if not rutas:
        rutas = ["app/src"]
    archivos: list[Path] = []
    for r in rutas:
        p = Path(r)
        if p.is_file():
            archivos.append(p)
        elif p.is_dir():
            for f in p.rglob("*"):
                if f.is_file() and f.suffix in EXT_CODIGO | EXT_TEXTO and not (set(f.parts) & IGNORAR_DIRS):
                    archivos.append(f)
        else:
            print(f"⚠ No existe: {r}")

    hallazgos = [h for f in sorted(archivos) for h in revisar_archivo(f)]
    errores = [h for h in hallazgos if h[0] == "errores"]
    advertencias = [h for h in hallazgos if h[0] == "advertencias"]

    for nivel, ruta, num, termino, motivo, texto in errores + advertencias:
        marca = "✖ ERROR" if nivel == "errores" else "▲ revisar"
        print(f"{marca}  {ruta}:{num}  «{termino}» — {motivo}\n           {texto}")

    print(f"\nArchivos revisados: {len(archivos)} · errores: {len(errores)} · advertencias: {len(advertencias)}")
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

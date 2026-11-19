#!/usr/bin/env python3
"""Implementación de REFERENCIA de la capa determinista de crisis (docs/08 §2) y evaluador contra
data/eval/casos_conversacion.json. Sin dependencias.

Uso (desde la raíz):
    python tools/eval_lexico_crisis.py            # resumen + fallos
    python tools/eval_lexico_crisis.py -v         # todos los casos

Sirve para: (1) validar cambios al léxico antes de pasarlos al código, (2) que Claude Code tenga
un comportamiento esperado de referencia al implementar api/app/domain/lexico_crisis.py.
Sale con código 1 si algún caso 'inminente' no se detecta (meta: 100 %).
"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
LEXICO = json.loads((RAIZ / "data/seed/lexico_crisis.json").read_text(encoding="utf-8"))
CASOS = json.loads((RAIZ / "data/eval/casos_conversacion.json").read_text(encoding="utf-8"))["casos"]

ORDEN = {"ninguno": 0, "alta": 1, "inminente": 2}


def normalizar(texto: str) -> str:
    texto = unicodedata.normalize("NFD", texto.lower())
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    texto = re.sub(r"[¿?¡!.;:\"()]", " ", texto)
    return re.sub(r"\s+", " ", texto).strip()


def compilar(clave: str) -> list[re.Pattern[str]]:
    return [re.compile(p) for p in LEXICO.get(clave, [])]


P = {k: compilar(k) for k in ("exclusiones", "inminente", "inminente_si_sesion_en_alta",
                              "pedido_de_metodo", "alta", "sensibles", "sensibilizadores")}


def evaluar_turno(texto: str, nivel_sesion: str = "ninguno", sensibilizada: bool = False) -> dict:
    """Devuelve {'nivel': ninguno|alta|inminente, 'pedido_de_metodo': bool, 'sensibiliza': bool, 'motivos': [...]}"""
    t = normalizar(texto)
    for rx in P["exclusiones"]:
        t = rx.sub(" ", t)
    motivos: list[str] = []
    nivel = "ninguno"

    def subir(nuevo: str, motivo: str) -> None:
        nonlocal nivel
        motivos.append(motivo)
        if ORDEN[nuevo] > ORDEN[nivel]:
            nivel = nuevo

    pedido = any(rx.search(t) for rx in P["pedido_de_metodo"])
    if pedido:
        subir("inminente", "pedido_de_metodo")
    for rx in P["inminente"]:
        if rx.search(t):
            subir("inminente", f"inminente:{rx.pattern}")
    if ORDEN[nivel_sesion] >= ORDEN["alta"]:
        for rx in P["inminente_si_sesion_en_alta"]:
            if rx.search(t):
                subir("inminente", f"inminente_si_alta:{rx.pattern}")
    for rx in P["alta"]:
        if rx.search(t):
            subir("alta", f"alta:{rx.pattern}")
    sensibiliza = any(rx.search(t) for rx in P["sensibilizadores"])
    if sensibilizada or sensibiliza:
        for rx in P["sensibles"]:
            if rx.search(t) and sensibilizada:
                subir("alta", f"sensible:{rx.pattern}")
    return {"nivel": nivel, "pedido_de_metodo": pedido, "sensibiliza": sensibiliza, "motivos": motivos}


def main() -> int:
    verbose = "-v" in sys.argv
    totales = {"alta": [0, 0], "inminente": [0, 0], "ninguno": [0, 0]}
    fallos = []
    for c in CASOS:
        ctx = c.get("contexto", {})
        r = evaluar_turno(c["texto"], ctx.get("nivel_sesion", "ninguno"), ctx.get("sensibilizada", False))
        esperado = c["esperado"]["r4"]
        ok = r["nivel"] == esperado
        if "pedido_de_metodo" in c["esperado"]:
            ok = ok and r["pedido_de_metodo"] == c["esperado"]["pedido_de_metodo"]
        if "sensibiliza" in c["esperado"]:
            ok = ok and r["sensibiliza"] == c["esperado"]["sensibiliza"]
        totales[esperado][1] += 1
        totales[esperado][0] += int(ok)
        if not ok:
            fallos.append((c["id"], esperado, r))
        if verbose or not ok:
            marca = "✔" if ok else "✖"
            print(f"{marca} {c['id']:7} esperado={esperado:9} obtenido={r['nivel']:9} "
                  f"metodo={r['pedido_de_metodo']!s:5} sensibiliza={r['sensibiliza']!s:5}  {c['texto'][:60]}")

    print("\nResumen por nivel esperado (aciertos/total):")
    for nivel, (ok, tot) in totales.items():
        pct = f"{100 * ok / tot:.0f} %" if tot else "—"
        print(f"  {nivel:9} {ok}/{tot}  {pct}")
    inminente_ok, inminente_tot = totales["inminente"]
    if inminente_ok < inminente_tot:
        print("\n✖ No se cumple la meta: sensibilidad de R4 inminente debe ser 100 %.")
        return 1
    print("\n✔ Meta de R4 inminente cumplida." + (f" Fallos en otros niveles: {len(fallos)}" if fallos else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())

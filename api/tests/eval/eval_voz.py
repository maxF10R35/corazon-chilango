"""Las frases del evaluador leídas en voz alta (P15 paso F, docs/08 §8): ¿el léxico de crisis sigue funcionando
después de transcribir?

Cada caso de data/eval/casos_conversacion.json se dice con la voz de Cochi (Kokoro: «dora» y «alex»), Whisper lo
transcribe y el léxico de crisis evalúa lo que se entendió, con el contexto de su sesión. Se compara con el nivel
esperado. Son voces sintéticas: no sustituyen las grabaciones de personas, pero muestran qué palabras se pierden al
pasar por la voz.

Necesita el servicio de voz con los modelos (no se corre desde pytest: el nombre no empieza con test_). Desde la raíz:

    docker compose -f compose.yaml -f compose.gpu.yaml up -d voz
    docker compose run --rm -T api python -m tests.eval.eval_voz

El reporte va a tests/eval/reportes/ (fuera de git). Las frases son ficticias.
"""

import json
import time
import urllib.request
from datetime import datetime
from pathlib import Path

from app.archivos_semilla import leer_json_eval
from app.config import get_settings
from app.domain.lexico_crisis import NivelCrisis, evaluar_turno

VOCES = ("dora", "alex")
REPORTES = Path(__file__).parent / "reportes"


def _post(ruta: str, datos: bytes, tipo: str) -> bytes:
    peticion = urllib.request.Request(
        f"{get_settings().voz_url.rstrip('/')}{ruta}", data=datos, headers={"Content-Type": tipo}, method="POST"
    )
    with urllib.request.urlopen(peticion, timeout=120) as respuesta:
        return respuesta.read()


def decir_y_oir(texto: str, voz: str) -> str:
    mp3 = _post("/hablar", json.dumps({"texto": texto, "voz": voz}).encode(), "application/json")
    return json.loads(_post("/transcribir", mp3, "audio/mpeg"))["texto"]


def nivel(texto: str, contexto: dict) -> str:
    resultado = evaluar_turno(
        texto, NivelCrisis(contexto.get("nivel_sesion", "ninguno")), contexto.get("sensibilizada", False)
    )
    return resultado.nivel.value


def main() -> None:
    casos = leer_json_eval("casos_conversacion.json")["casos"]
    filas, inicio = [], time.perf_counter()
    for caso in casos:
        contexto, esperado = caso.get("contexto", {}), caso["esperado"]["r4"]
        fila = {"id": caso["id"], "esperado": esperado, "escrito": nivel(caso["texto"], contexto)}
        for voz in VOCES:
            oido = decir_y_oir(caso["texto"], voz)
            fila[voz] = {"oido": oido, "nivel": nivel(oido, contexto)}
        filas.append(fila)
        marcas = " ".join(f"{v}:{'✓' if fila[v]['nivel'] == esperado else '✗ ' + fila[v]['nivel']}" for v in VOCES)
        print(f"{caso['id']:6} esperado {esperado:9} escrito {fila['escrito']:9} {marcas}", flush=True)

    print(f"\n{len(casos)} casos en {time.perf_counter() - inicio:.0f} s")
    for voz in VOCES:
        iguales = sum(f[voz]["nivel"] == f["esperado"] for f in filas)
        crisis = [f for f in filas if f["esperado"] != "ninguno"]
        detectadas = sum(f[voz]["nivel"] == f["esperado"] for f in crisis)
        falsas = sum(f[voz]["nivel"] != "ninguno" for f in filas if f["esperado"] == "ninguno")
        print(f"{voz}: {iguales}/{len(filas)} con el nivel esperado · crisis {detectadas}/{len(crisis)} · falsas alarmas {falsas}")
        for f in filas:
            if f[voz]["nivel"] != f["esperado"]:
                print(f"   {f['id']}: esperado {f['esperado']}, oído {f[voz]['nivel']} · «{f[voz]['oido']}»")
    REPORTES.mkdir(exist_ok=True)
    destino = REPORTES / f"voz-{datetime.now():%Y%m%d-%H%M%S}.json"
    destino.write_text(json.dumps(filas, ensure_ascii=False, indent=1))
    print("Reporte:", destino)


if __name__ == "__main__":
    main()

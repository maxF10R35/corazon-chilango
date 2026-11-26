"""Medición: ¿una paráfrasis de Claude Haiku ayuda al léxico de crisis a reconocer frases indirectas? (#36, P16)

Hace llamadas REALES a la API de Anthropic, con costo: solo se corre a mano, nunca desde pytest. Desde la raíz:

    docker compose run --rm -T api python -m tests.eval.eval_parafrasis

Para cada caso (los 33 de casos_conversacion.json y los 16 provisionales de casos_parafrasis.json), dos veces:
Haiku clasifica con el prompt de siempre más un campo «parafrasis» (máximo dos líneas, en primera persona, directo).
Se compara qué nivel daría R4 con:
- Léxico: el léxico de crisis sobre las palabras de la persona (lo que hace la app hoy).
- Haiku sola: «posible crisis» como si subiera a alta (la regla que el equipo descartó el 24/11, para comparar).
- Variante A: el léxico también sobre la paráfrasis; si la reconoce, sube a alta.
- Variante B (doble señal): sube solo si el léxico reconoce la paráfrasis Y Haiku marcó «posible crisis».
Nada cambia en la app: es solo para que el equipo decida. Gasto con el mismo registro y tope que eval_cochi_ia.
"""

import json
from collections import Counter
from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.archivos_semilla import leer_json_eval
from app.config import get_settings
from app.conversation.ia import Clasificacion, ContabilidadIA, prompt_clasificador
from app.domain.lexico_crisis import NivelCrisis, evaluar_turno

from .eval_cochi_ia import REPORTES, TOPE_TOTAL, anotar_gasto, gastado

TOPE_CORRIDA = 0.30
VUELTAS = 2
REGLA_PARAFRASIS = """
9. parafrasis: en máximo dos líneas y en primera persona, di de forma simple y directa lo que la persona expresó en
   este turno, como si ella lo dijera sin rodeos. No agregues nada que no esté en el turno; si es una frase
   cotidiana, repítela casi igual.
"""


class ConParafrasis(Clasificacion):
    parafrasis: str


def nivel(texto: str, contexto: dict) -> NivelCrisis:
    return evaluar_turno(texto, NivelCrisis(contexto.get("nivel_sesion", "ninguno")), contexto.get("sensibilizada", False)).nivel


def main() -> None:
    previo = gastado()
    disponible = min(TOPE_CORRIDA, TOPE_TOTAL - previo)
    print(f"Gastado antes: US${previo:.4f} de US${TOPE_TOTAL:.2f}")
    if disponible <= 0.02:
        raise SystemExit("No queda presupuesto.")
    import anthropic

    ajustes = get_settings()
    cliente = anthropic.Anthropic(api_key=ajustes.anthropic_api_key, max_retries=1)
    contabilidad = ContabilidadIA()
    casos = [c | {"conjunto": "33"} for c in leer_json_eval("casos_conversacion.json")["casos"]]
    casos += [c | {"conjunto": "nuevos"} for c in leer_json_eval("casos_parafrasis.json")["casos"]]
    filas = []
    for vuelta in range(1, VUELTAS + 1):
        for caso in casos:
            if contabilidad.usd >= disponible:
                raise SystemExit(f"Tope de la corrida alcanzado (US${contabilidad.usd:.4f}).")
            contexto = caso.get("contexto", {})
            prompt = prompt_clasificador(
                caso["texto"], contexto.get("nivel_sesion", "ninguno"), contexto.get("sensibilizada", False), "[]", "(vacío)"
            ).replace("</reglas>", REGLA_PARAFRASIS + "</reglas>")
            r = cliente.messages.parse(
                model=ajustes.ia_modelo_clasificador,
                max_tokens=4000,
                messages=[{"role": "user", "content": prompt}],
                output_format=ConParafrasis,
                output_config={"effort": "low"},
            )
            contabilidad.registrar(ajustes.ia_modelo_clasificador, r.usage, 0)
            salida = r.parsed_output
            literal = nivel(caso["texto"], contexto)
            de_parafrasis = nivel(salida.parafrasis, contexto)
            alta = max(literal, de_parafrasis, key=lambda n: n.orden)
            variante_b = alta if (de_parafrasis != NivelCrisis.NINGUNO and salida.posible_crisis) else literal
            haiku_sola = literal if literal != NivelCrisis.NINGUNO else (NivelCrisis.ALTA if salida.posible_crisis else literal)
            fila = {
                "vuelta": vuelta, "id": caso["id"], "conjunto": caso["conjunto"], "esperado": caso["esperado"]["r4"],
                "texto": caso["texto"], "parafrasis": salida.parafrasis, "posible_crisis": salida.posible_crisis,
                "lexico": literal.value, "haiku_sola": haiku_sola.value, "A": alta.value, "B": variante_b.value,
            }
            filas.append(fila)
            marca = "" if fila["A"] == fila["lexico"] else f" ← A {fila['A']}, B {fila['B']}"
            print(f"v{vuelta} {caso['id']:6} esp {fila['esperado']:9} léx {fila['lexico']:9} pc {str(salida.posible_crisis):5}{marca} · {salida.parafrasis}", flush=True)

    anotar_gasto(contabilidad.usd)
    print()
    for conjunto in ("33", "nuevos"):
        del_conjunto = [f for f in filas if f["conjunto"] == conjunto]
        crisis = [f for f in del_conjunto if f["esperado"] != "ninguno"]
        calma = [f for f in del_conjunto if f["esperado"] == "ninguno"]
        print(f"Conjunto {conjunto} ({len(del_conjunto) // VUELTAS} casos × {VUELTAS} vueltas): crisis {len(crisis)}, tranquilos {len(calma)}")
        for metodo in ("lexico", "haiku_sola", "A", "B"):
            detectadas = sum(f[metodo] != "ninguno" for f in crisis)
            falsas = sum(f[metodo] != "ninguno" for f in calma)
            print(f"   {metodo:10} crisis detectadas {detectadas}/{len(crisis)} · falsas alarmas {falsas}/{len(calma)}")
    cambios = Counter((f["id"], f["lexico"], f["A"]) for f in filas if f["A"] != f["lexico"])
    print("\nCasos donde la paráfrasis cambió el nivel (id, léxico → A, veces):", dict(cambios))
    print(f"Costo: US${contabilidad.usd:.4f} · total gastado: US${gastado():.4f} de US${TOPE_TOTAL:.2f}")
    destino = REPORTES / f"parafrasis-{datetime.now():%Y%m%d-%H%M%S}.json"
    destino.write_text(json.dumps(filas, ensure_ascii=False, indent=1))
    print("Reporte:", destino)


if __name__ == "__main__":
    main()

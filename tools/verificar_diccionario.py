"""Compara docs/02_diccionario_datos.md §1 con los modelos de api/app/models/ (P11).

Revisa, en las dos direcciones, que cada entidad tenga fila y que cada campo del modelo esté en el diccionario y
viceversa. Lee los modelos con `ast`: no necesita instalar las dependencias de la API.

Uso, desde la raíz del repo:  python3 tools/verificar_diccionario.py
"""

import ast
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
MODELOS = RAIZ / "api" / "app" / "models"
DICCIONARIO = RAIZ / "docs" / "02_diccionario_datos.md"


def campos_de_los_modelos() -> dict[str, set[str]]:
    modelos: dict[str, set[str]] = {}
    for archivo in sorted(MODELOS.glob("*.py")):
        for nodo in ast.parse(archivo.read_text(encoding="utf-8")).body:
            es_tabla = isinstance(nodo, ast.ClassDef) and any(
                k.arg == "table" and isinstance(k.value, ast.Constant) and k.value.value is True for k in nodo.keywords
            )
            if es_tabla:
                modelos[nodo.name] = {c.target.id for c in nodo.body if isinstance(c, ast.AnnAssign)}
    return modelos


def _partes(texto: str) -> list[str]:
    """Separa la lista de campos por comas, sin cortar dentro de paréntesis."""
    partes, profundidad, actual = [], 0, ""
    for letra in texto:
        profundidad += {"(": 1, ")": -1}.get(letra, 0)
        if letra == "," and profundidad == 0:
            partes.append(actual)
            actual = ""
        else:
            actual += letra
    return [*partes, actual]


def campos_del_diccionario() -> dict[str, list[str]]:
    texto = DICCIONARIO.read_text(encoding="utf-8")
    seccion = texto[texto.index("## 1.") : texto.index("## 2.")]
    entidades: dict[str, list[str]] = {}
    for linea in seccion.splitlines():
        fila = re.match(r"\| `(\w+)` \| (.+?) \| ", linea)
        if fila:
            nombres = (re.match(r"\s*\**([a-z_]+)", parte) for parte in _partes(fila.group(2)))
            entidades[fila.group(1)] = [n.group(1) for n in nombres if n]
    return entidades


def main() -> int:
    modelos, diccionario = campos_de_los_modelos(), campos_del_diccionario()
    problemas = [f"`{e}` es un modelo sin fila en docs/02 §1" for e in sorted(set(modelos) - set(diccionario))]
    problemas += [f"`{e}` está en docs/02 §1 y no es un modelo" for e in sorted(set(diccionario) - set(modelos))]
    for entidad in sorted(set(modelos) & set(diccionario)):
        reales, citados = modelos[entidad], set(diccionario[entidad])
        problemas += [f"`{entidad}.{c}` está en el modelo y no en docs/02" for c in sorted(reales - citados)]
        problemas += [f"`{entidad}.{c}` está en docs/02 y no en el modelo" for c in sorted(citados - reales)]
    for problema in problemas:
        print(f"✖ {problema}")
    print(f"Entidades revisadas: {len(set(modelos) & set(diccionario))} · diferencias: {len(problemas)}")
    return 1 if problemas else 0


if __name__ == "__main__":
    sys.exit(main())

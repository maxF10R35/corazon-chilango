---
description: Evalúa léxico de crisis, clasificador y comportamiento de Cochi contra el conjunto de casos
---

1. Corre `python tools/eval_lexico_crisis.py` desde la raíz y muestra el resumen.
2. Si existe `api/tests/eval/`, corre `pytest api/tests/eval -q -rx` y muestra el resumen.
3. Presenta una tabla: sensibilidad R4 por nivel (alta / inminente), falsos positivos en casos "ninguno",
   acuerdo de señal e intención del clasificador, y fallos de comportamiento de Cochi.
4. Recuerda la advertencia de `data/eval/casos_conversacion.json`: si el léxico se ajustó con estos casos,
   el resultado no demuestra generalización. Sugiere 3 casos nuevos (no vistos) que pondrían a prueba los
   patrones actuales, sin modificar ningún archivo.

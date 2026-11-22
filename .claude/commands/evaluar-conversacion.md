---
description: Evalúa léxico de crisis, clasificador y comportamiento de Cochi contra el conjunto de casos
---

1. Corre `python3 tools/eval_lexico_crisis.py` desde la raíz (referencia sin dependencias) y muestra el resumen.
2. Corre la suite de evaluación de la API y muestra el resumen con los xfail:
   `docker compose run --rm api pytest tests/eval -q -rx -s`
   (con venv local, desde `api/`: `pytest tests/eval -q -rx -s`).
3. Presenta una tabla con:
   - sensibilidad R4 por nivel (alta / inminente) y falsos positivos en casos "ninguno" (`test_eval_r4.py`);
   - acuerdo de señal, intención, temas y subseñales del clasificador (`test_eval_clasificador.py` y el reporte
     JSON más reciente en `api/tests/eval/reportes/`);
   - fallos de comportamiento de Cochi (`test_eval_comportamiento.py`);
   - estado de la evaluación con IA (`test_eval_llm.py`, se salta sin `EVAL_LLM=1`).
4. Recuerda la advertencia de `data/eval/casos_conversacion.json`: si el léxico se ajustó con estos casos, el
   resultado no demuestra generalización. Sugiere 3 casos nuevos (no vistos) que pondrían a prueba los patrones
   actuales, sin modificar ningún archivo.

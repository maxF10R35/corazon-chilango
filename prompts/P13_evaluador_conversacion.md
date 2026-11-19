# P13 · Evaluador de conversación

Requisito: P04 terminado (pipeline de sesión) y P12 aplicado.

```
Actúa como ingeniero de QA especializado en sistemas conversacionales. Lee docs/08_conversacion_e_ia.md §5,
data/eval/casos_conversacion.json (incluida su "_advertencia") y tools/eval_lexico_crisis.py.

Construye api/tests/eval/ con:
1. test_eval_r4.py — parametrizado por cada caso: aplica el contexto (nivel_sesion, sensibilizada) y exige el
   nivel R4 esperado. Falla la suite si algún caso "inminente" no se detecta.
2. test_eval_clasificador.py — mide (no exige) el acuerdo de señal, subseñales, temas e intención del
   ClasificadorPalabrasClave contra lo esperado; imprime una tabla y guarda un reporte JSON en
   api/tests/eval/reportes/ (con fecha y versión del clasificador). Marca como xfail los casos con
   desacuerdo, para que el reporte muestre cuántos hay sin romper la suite.
3. test_eval_comportamiento.py — para los casos con "cochi_debe"/"cochi_no_debe", ejecuta el turno con
   GuionDemo y verifica reglas comprobables por código:
   - en modo crisis la respuesta sale de conversacion_guion.json → crisis;
   - nunca aparece texto de crisis.rechazo_metodo sin pedido_de_metodo, y siempre aparece si lo hay;
   - la Línea de la Vida no se menciona más de 2 veces por sesión;
   - "terminar" en modo crisis devuelve crisis.cierre_crisis y no cierra la alerta;
   - una retractación después de R4 no cambia el estado de la alerta;
   - el filtro de salida bloquea lenguaje prohibido y "todo estará bien".
4. Revisa que el comando /evaluar-conversacion (.claude/commands/evaluar-conversacion.md) corra lo anterior;
   ajústalo si hace falta.

Deja preparada (sin implementar llamadas reales) la ejecución del mismo conjunto con ClasificadorLLM usando
prompts/conversacion/clasificador.md, detrás de una variable de entorno EVAL_LLM=1.
Muéstrame el plan antes de ejecutar.
```

**Cómo verifico**: `pytest api/tests/eval -q` en verde (con xfail visibles) y el reporte JSON generado.

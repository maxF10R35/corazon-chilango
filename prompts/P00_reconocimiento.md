# P00 · Reconocimiento (sin escribir código)

```
Actúa como ingeniero de software senior y analista de sistemas de información. Antes de escribir
cualquier código necesito confirmar que entendiste el proyecto.

Lee, en este orden: CLAUDE.md, docs/00_contexto.md, docs/01_proceso_y_reglas.md,
docs/02_diccionario_datos.md, docs/03_roles_y_permisos.md, docs/04_pantallas_y_lenguaje.md,
docs/05_guion_demo.md y docs/07_backlog.md. Revisa también los archivos de data/seed/.
Consulta docs/referencias/ solo si algo no queda claro.

Entrega, sin crear ni modificar archivos:
1. Un resumen de 10 líneas máximo del sistema y del objetivo de esta etapa.
2. Una tabla de las transiciones de estado de una alerta (de → a, disparador, quién).
3. Para cada escenario de docs/05_guion_demo.md: qué entidades se crean o cambian.
4. Contradicciones o huecos que encuentres entre docs y datos semilla (con archivo y línea).
5. Máximo 5 preguntas para mí, solo las que bloqueen el diseño técnico.

No propongas todavía estructura de código.
```

**Cómo verifico**: la tabla de transiciones debe coincidir con la sección 3 de `docs/01`. Si encuentra
contradicciones reales, corrígelas en los docs antes de pasar a P01.

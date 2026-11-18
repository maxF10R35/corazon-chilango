# P10 · Pruebas de escenarios, lenguaje y accesibilidad

```
Fase 10. Actúa como QA y como revisor de ética de datos.

1. tests/test_escenarios.py: los escenarios 1 a 5 de docs/05 completos a nivel API (TestClient),
   cada paso con su aserción. Deben pasar desde una base recién reiniciada.
2. Ejecuta /verificar-privacidad y /revisar-lenguaje y corrige lo que salga.
3. Revisión de accesibilidad de cada pantalla: tamaños de letra, objetivos táctiles,
   accessibilityLabel, estados sin depender del color, contraste (calcula la razón de contraste
   de las combinaciones del tema y reporta las que no lleguen a AA).
4. Revisión de coherencia: recorre docs/02 §2 y confirma que cada elemento existe en pantalla y
   que no hay elementos en pantalla sin fila en la tabla. Reporta diferencias en una tabla.
5. Revisión de mensajes: que ningún texto prometa atención de emergencia, diagnostique o infantilice.

Entrega un reporte docs/REPORTE_CALIDAD.md con hallazgos, severidad y estado (corregido / pendiente).
No corrijas nada de severidad alta sin mostrarme antes el cambio propuesto.
```

**Cómo verifico**: `pytest -q` en verde con la base reiniciada; lee el reporte completo.

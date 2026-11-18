---
description: Cierra una fase - pruebas, lenguaje, bitácora y propuesta de commit
argument-hint: "<número de fase, p. ej. 3>"
---

Vamos a cerrar la fase $ARGUMENTS de docs/07_backlog.md.

1. Corre `pytest -q` en `api/` (si existe) y muestra el resumen.
2. Corre `python tools/check_lenguaje.py app/src` (si existe la carpeta).
3. Compara lo hecho contra el "criterio de terminado" de la fase en docs/07_backlog.md:
   cumple / no cumple, con evidencia.
4. Si algo no cumple, detente y dime qué falta. No marques la fase como terminada.
5. Si cumple, agrega una entrada en docs/BITACORA.md con la plantilla (incluida la sección
   "Uso de IA" con el prompt de la fase en `prompts/`), y propón un mensaje de commit
   en español con formato `tipo(ámbito): descripción`. Espera mi OK para hacer el commit.

---
description: Recorre un escenario del guion de demo contra la API y reporta cada paso
argument-hint: "<número de escenario 1-6>"
---

Ensaya el escenario $ARGUMENTS de docs/05_guion_demo.md contra la API local (http://localhost:8000).

1. Verifica que la API esté arriba (`GET /health`); si no, dime cómo levantarla y detente.
2. `POST /demo/reset`.
3. Ejecuta cada paso del escenario con llamadas HTTP (usa el encabezado X-Demo-User correcto y
   /demo/reloj cuando el guion adelanta tiempo).
4. Después de cada paso muestra: acción · respuesta resumida · estado esperado según el guion · ✔/✖.
5. Al final: tabla resumen y, si algo falló, la causa más probable con archivo y línea.
   No modifiques código en este comando.

---
description: Busca lenguaje prohibido en los textos visibles y propone correcciones
argument-hint: "[ruta opcional, por defecto app/src]"
---

Revisa el lenguaje de los textos visibles de la app.

1. Desde la raíz del repo ejecuta `python tools/check_lenguaje.py $ARGUMENTS`
   (si no te di ruta, usa `app/src`).
2. Para cada ERROR, propone el texto corregido siguiendo docs/04_pantallas_y_lenguaje.md
   (señales descriptivas con confianza, estados válidos, trato de usted, 911, +52).
3. Para cada advertencia, dime si es un problema real o un falso positivo, y por qué.
4. Busca además, leyendo `app/src/copy/es-MX.ts`, textos que: prometan atención de emergencia,
   suenen a diagnóstico, presenten una emoción como hecho, infantilicen o usen diminutivos.
5. Presenta una tabla: archivo:línea · texto actual · problema · texto propuesto.
   No apliques cambios hasta que yo lo apruebe.

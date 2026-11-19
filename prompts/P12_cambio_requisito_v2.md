# P12 · Aplicar CAMBIOS v2 (decisiones de los ejercicios con Cochi)

Úsalo **una vez**, justo después de copiar el paquete v2 al proyecto, sin importar en qué fase vayas.
Si todavía no empiezas P02, este prompt solo verifica los docs y las fases siguientes ya los toman en cuenta.

```
Actúa como ingeniero senior y responsable de calidad. Hubo un cambio de requisitos importante: el equipo
hizo 4 ejercicios de conversación con el asistente "Cochi" y tomó 16 decisiones (D1–D16).

Lee, en este orden: docs/CAMBIOS_v2.md, CLAUDE.md (reglas 5, 5b, 5c y 11), docs/01_proceso_y_reglas.md,
docs/02_diccionario_datos.md, docs/03_roles_y_permisos.md, docs/08_conversacion_e_ia.md,
docs/09_contactos_y_ficha.md, y los JSON de data/seed/ y data/eval/.

Fase 1 · Diagnóstico (modo plan, no modifiques nada):
1. Dime qué fases del backlog (docs/07) ya están implementadas en el repo, con evidencia (archivos, pruebas).
2. Para cada decisión D1–D16 arma una tabla:
   decisión · ¿afecta código ya existente? (sí/no/aún no existe) · archivos a cambiar · pruebas nuevas · riesgo.
3. Revisa contradicciones entre los docs v2 (por ejemplo, estados de Vinculo en 02 vs 09, plazos en 01 vs
   config_reglas.json, textos de 04 vs conversacion_guion.json). Lístalas con archivo y línea.
4. Corre `python tools/eval_lexico_crisis.py` y reporta el resultado.
5. Propón el orden de implementación en pasos pequeños (máximo 8), empezando por el dominio
   (lexico_crisis, reglas R4 por niveles, R5, máquina de estados) con pruebas primero.
Espera mi aprobación.

Fase 2 · Implementación (solo lo que ya existe en el repo; lo que aún no existe lo harán las fases
siguientes con sus prompts):
- Un paso a la vez. Pruebas primero en dominio. Al terminar cada paso: pytest + check_lenguaje y un commit
  en español `feat(v2): Dn …`.
- api/app/domain/lexico_crisis.py debe comportarse igual que la implementación de referencia de
  tools/eval_lexico_crisis.py (agrega una prueba que recorra data/eval/casos_conversacion.json y exija
  el mismo nivel R4 en todos los casos).
- No agregues estados de alerta. R5 y R4 inminente usan los 8 estados existentes.
- Nada de texto de conversación persistido (vuelve a correr test_privacidad).
- Si algo de los docs es ambiguo, detente y pregúntame; anota la duda en docs/BITACORA.md.

Fase 3 · Cierre:
- Actualiza docs/CAMBIOS_v2.md agregando una columna "Estado" (implementado / pendiente en fase Pxx).
- Entrada en docs/BITACORA.md tipo "Cambio de requisito v2" con uso de IA.
```

**Cómo verifico**
- La tabla de la fase 1 debe cubrir las 16 decisiones.
- `python tools/eval_lexico_crisis.py` → "Meta de R4 inminente cumplida".
- Si ya tienes API: con `X-Demo-User: P-0031`, una conversación con "a veces quisiera ya no estar vivo" crea una
  alerta R4 alta dirigida a F-TONO (contacto para momentos difíciles), y "nonono, no le avises" **no** la cierra.

# Declaración de uso de inteligencia artificial

Esta declaración se armó a partir de `docs/BITACORA.md` (una entrada por fase, cada una con su sección «Uso de IA») y
del historial de git. Lo que esas fuentes no registran está marcado como **[Completar: …]** para que el equipo lo
llene; no lo suponemos.

## 1. Qué herramienta usamos y cómo

- **Herramienta**: Claude Code (Anthropic), un asistente de programación que trabaja dentro de nuestro repositorio
  desde VS Code, en WSL. En 48 de los 49 commits del repositorio aparece como coautor «Claude Opus 5.5»; el commit
  restante es el del kit de arranque.
- **Periodo**: del 17 al 23 de noviembre de 2026.
- **Método**: trabajamos por fases (`prompts/P00` a `P13`). En cada fase la IA leía la especificación (`docs/`),
  proponía un plan corto y **esperaba nuestra aprobación** antes de escribir código. Cada decisión que no estaba en
  los documentos nos la preguntó o la dejó anotada como pendiente. Al cerrar cada fase corrimos las pruebas y la
  revisión de lenguaje, anotamos la fase en la bitácora y aprobamos el commit.
- **Comandos del proyecto** (`.claude/commands/`) que la IA ejecutó a petición nuestra: `/revisar-lenguaje`,
  `/verificar-privacidad` y `/cerrar-fase`; en P13 ajustó `/evaluar-conversacion` para correr en Docker.
- **Origen del material de partida**: [Completar: quién preparó el kit de arranque del 17/11 (`GUIA_DE_ARRANQUE.md`,
  `docs/`, `prompts/`) y el paquete v2 de los ejercicios de conversación con Cochi, y si se usó IA para hacerlo.]
- **Otras herramientas**: [Completar: si usamos otras herramientas de IA para el documento escrito, la presentación o
  los ejercicios de conversación.]

## 2. Para qué la usamos en cada fase y qué decidimos nosotros

| Fecha | Fase | Para qué usamos la IA | Qué revisamos y decidimos nosotros |
|-------|------|-----------------------|------------------------------------|
| 18/11 | P00 · Reconocimiento | Resumir el diseño, encontrar contradicciones y huecos, y redactar los cambios en `docs/` | Respondimos sus preguntas y definimos los niveles de alerta, los plazos y la jerarquía de contactos |
| 18/11 | P01 · Esqueleto | Armar el monorepo (API y app), la configuración y la verificación | Indicamos dónde estaba el código previo y elegimos el entorno de Python |
| 18/11 | P02 · Modelos y semilla | Modelos de datos, reloj simulado, carga de la semilla ficticia y sus pruebas | Aprobamos las claves técnicas, la vigencia calculada y el manejo de la zona horaria |
| 18/11 | P03 · Dominio | Pruebas e implementación de las reglas, la máquina de estados, los plazos y los permisos | Aprobamos las pruebas y las interpretaciones antes de implementar; decidimos qué pasa sin familiares |
| 19/11 | Integración v2 | Revisar el paquete v2, compararlo contra el kit para aislar los cambios y redactar la integración | Decidimos los 4 choques con nuestras decisiones del 18/11 (`docs/CAMBIOS_v2.md`) |
| 19/11 | P12 · Cambio de requisito v2 | Modelos, semilla y dominio v2 (R4 en dos niveles, R5, contacto para momentos difíciles) | Aprobamos el plan por pasos |
| 21/11 | P04 · Conversación y privacidad | El flujo de la plática con Cochi, el léxico de crisis, el clasificador y la auditoría de privacidad | Aprobamos el plan; decidimos R1 con alerta abierta, el nombre en la R5 y proteger los nombres hacia la IA |
| 21/11 | P13 · Evaluador | El evaluador de conversación con los casos de los ejercicios | Aprobamos el plan y la regla de la pregunta directa |
| 21/11 | P05 · API | La API por rol, sus pruebas y el documento `docs/API.md` | Aprobamos el plan y las decisiones de la línea base, «No era así» y el apoyo humano |
| 21/11 | P06 · App base | Tema accesible, textos, entrada por perfil, permisos y configuración con Cochi | Aprobamos el plan, la persona nueva para el primer uso y 14 cambios de lenguaje |
| 22/11 | P07 · App de la persona mayor | Platicar, la plática con Cochi, Mi familia y Ajustes, con recorridos en el navegador | Aprobamos el plan, el alcance de «Borrar mi historial», los dos caminos para pedir que agreguen a alguien y 11 cambios de lenguaje |
| 22/11 | P08 · App del familiar | Alertas, Resumen, Contactos y Ficha | Aprobamos el plan; decidimos hablarle de usted al familiar y que el apoyo humano vaya solo a Coordinación; aprobamos 9 cambios de lenguaje |
| 22/11 | P09 · Coordinación y Panel | Pantallas de Coordinación y Panel de demo | Aprobamos el plan; definimos el horario de Coordinación y dejar «Generar propuesta de ficha» deshabilitado; aprobamos 2 cambios de lenguaje |
| 23/11 | P10 · Calidad | Escenarios por la API y en pantalla, auditorías de privacidad y lenguaje, accesibilidad, coherencia y el reporte de calidad | Aprobamos el plan y las pruebas en pantalla en Docker; aprobamos los 2 hallazgos de severidad alta antes de corregirlos y los cambios a los textos de Cochi |
| 23/11 | P11 · Documentación | Diccionario final, arquitectura, manual con capturas, esta declaración y la lista de pendientes | Aprobamos el plan, que la IA generara las capturas y dejar «Reiniciar datos» como primer paso de la demo |

Fuera de las fases (22/11), la IA preparó un resumen de avance de dos páginas para el equipo y abrió un túnel temporal
para compartir la demo con colegas, con nuestra cuenta y con acceso por enlace, como lo pedimos; después lo cerramos.

## 3. Qué hizo la IA y qué no

- **Hizo**: escribió el código de la API y de la app, las pruebas, los scripts de verificación, los textos de la app
  y del guion de Cochi (que nosotros aprobamos fila por fila en las revisiones de lenguaje) y buena parte de la
  documentación técnica.
- **No hizo**: no tomó las decisiones de diseño, de ética ni de privacidad; nosotros las tomamos (tabla anterior y
  «Decisiones del equipo» en la bitácora). No tuvo datos reales de ninguna persona: todos los datos son ficticios.
- **La app no usa IA**: Cochi responde con un guion fijo aprobado y el clasificador es determinista (palabras clave).
  El modo con IA está preparado (prompts y seudonimización) pero no habilitado (`docs/ARQUITECTURA.md` §4).

## 4. Cómo verificamos lo que generó

- **Pruebas automáticas**: 675 de la API (incluidos los escenarios 1 a 10 de la demo), 233 de la app y 9 en pantalla
  en un celular simulado (escenarios 1 a 5 y accesibilidad). Resultados en `docs/REPORTE_CALIDAD.md`.
- **Pruebas de las pruebas**: en P03, P06 a P10, P12 y P13 rompimos a propósito comportamientos del código para
  comprobar que las pruebas fallaban; cuando alguno «sobrevivió», se agregó o se corrigió la prueba.
- **Recorridos en el navegador** de los escenarios del guion y comparación con las capturas originales.
- **Revisiones**: lenguaje prohibido en cada fase, auditoría de privacidad (P04 y P10), accesibilidad y contraste
  (P10), coherencia del diccionario con los modelos y las pantallas (P10 y P11) y arranque desde cero en un clon
  limpio (P11).

## 5. Errores de la IA que detectamos y corregimos

- **P08**: un recorrido en el navegador usó el servidor y la API que teníamos corriendo y **reinició nuestros datos
  de demo** varias veces. Desde entonces los recorridos usan una API aparte, con su propia base.
- **P10**: afirmó (en el resumen PDF y en mensajes) que P10 incluía una app instalable para Android, lo que no estaba
  en ningún documento; se corrigió el PDF. En la revisión de lenguaje propuso quitar «o tocan la puerta» de un texto
  de crisis sin advertir que es parte del protocolo (`docs/08` §4); se detectó antes de aplicarlo. Al revisar
  `docs/02` contó mal las filas y agregó 4 duplicadas; se quitaron antes del commit.
- **P11**: en la tabla de arquitectura atribuyó a `docs/07` cosas que ese documento no dice; se corrigió antes del
  commit.
- **Pruebas que pasaban por la razón equivocada**: las mutaciones encontraron varias (por ejemplo, una API falsa que
  compartía un objeto con la prueba); se corrigieron. El detalle está en cada fase de la bitácora.

Todos los textos de crisis siguen pendientes de validar con especialistas (`docs/DECISIONES_PENDIENTES.md`).

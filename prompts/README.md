# Prompts para Claude Code

Cada archivo `Pxx_*.md` es un prompt listo para copiar y pegar en Claude Code (panel de VS Code o terminal).
Van en orden; cada uno asume que el anterior quedó terminado y con commit.

## Ritual por prompt (5 pasos)

1. **Sesión limpia**: `/clear` al empezar cada fase (CLAUDE.md se vuelve a cargar solo).
2. **Modo plan**: pulsa `Shift+Tab` hasta ver "plan mode", pega el prompt. Claude Code propone un plan sin tocar archivos.
3. **Revisa el plan** con la lista de abajo. Si algo falta, responde: "Ajusta el plan: …". Cuando esté bien: "Aprobado, ejecuta".
4. **Verifica tú** lo que diga el bloque "Cómo verifico" del prompt (no te quedes solo con "ya quedó").
5. **Cierra la fase**: `/cerrar-fase` (comando del proyecto) → pruebas, revisión de lenguaje, bitácora y commit.

## Lista para revisar un plan
- ¿Lee los docs que el prompt indica antes de codificar?
- ¿Cada regla o transición nueva tiene su prueba?
- ¿Algo guarda texto de la conversación? (debe ser **no**)
- ¿Inventa estados, campos o pantallas que no están en `docs/`? (debe ser **no**)
- ¿Los textos visibles van a `app/src/copy/es-MX.ts`?

## Si algo sale mal
Usa `PLANTILLA_correccion.md`. Describe síntoma, pasos para reproducir, lo esperado y pide **causa raíz antes de arreglar**.

## Si la sesión se alarga
`/compact` conserva un resumen y libera contexto. Si Claude Code empieza a contradecir los docs, `/clear` y pega
de nuevo el prompt de la fase con "Continúa desde: …".

## Comandos del proyecto (`.claude/commands/`)
| Comando | Para qué |
|---------|----------|
| `/revisar-lenguaje` | Busca lenguaje prohibido y propone textos corregidos |
| `/verificar-privacidad` | Audita que ningún texto de conversación se persista |
| `/cerrar-fase <n>` | Pruebas + lenguaje + bitácora + propuesta de commit |
| `/ensayar-demo <escenario>` | Recorre un escenario de `docs/05_guion_demo.md` contra la API y reporta |
| `/evaluar-conversacion` | Corre el conjunto de casos contra el léxico de crisis, el clasificador y Cochi |

## v2 (después de los ejercicios con Cochi)
- El paquete v2 se integró a mano sobre la versión del 18/11 (ver `docs/CAMBIOS_v2.md` §Integración); **no** se copió
  encima como decía su guía de instalación.
- `P12_cambio_requisito_v2.md`: aplica D1–D16 al código que ya existe (P02 y P03).
- `P13_evaluador_conversacion.md`: después de P04 y P12.
- `conversacion/`: prompts de la IA (Cochi y clasificador) para el modo LLM futuro. **No son prompts para pegar en
  Claude Code**: son archivos que la app usará.

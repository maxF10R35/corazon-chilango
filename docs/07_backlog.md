# 07 · Backlog por fases (cada fase = un prompt en `prompts/`)

| Fase | Prompt | Entregable | Criterio de "terminado" |
|------|--------|-----------|-------------------------|
| 0 | P00 | Entendimiento verificado | Claude Code resume el sistema sin contradicciones y lista dudas |
| 1 | P01 | Monorepo con API y app arrancando | `uvicorn` responde `/health`; `expo start --web` muestra pantalla base |
| 2 | P02 | Modelos + carga de semilla + reinicio | `POST /demo/reset` carga personas, vínculos, consentimientos, sesiones |
| 3 | P03 | Dominio: reglas R1–R4, máquina de estados, plazos, reloj | ≥ 25 pruebas; todas las transiciones de `01` probadas |
| 4 | P04 | Pipeline de sesión + conversación guionada + léxico | Prueba de privacidad: ningún texto persistido; escenario 3 pasa |
| 5 | P05 | API REST con permisos y bitácora | Matriz de `03` probada (403 donde aplica); OpenAPI legible |
| 6 | P06 | App: tema, copy, navegación, login, perfiles, permisos | `check_lenguaje.py` sin errores; +52; interruptores por tipo |
| 7 | P07 | App: pantalla A, conversación, SOS, ajustes, revocación | Escenarios 1, 3 y 4 navegables |
| 8 | P08 | App: vista familiar B y C | Estados válidos + responsable + tiempo restante; leyenda fija |
| 9 | P09 | App: Coordinación + Panel de demo | Escenario 2 completo con reloj simulado |
| 10 | P10 | Pruebas E2E del guion + revisión de lenguaje y accesibilidad | Escenarios 1–5 pasan como pruebas y en pantalla |
| 11 | P11 | Documentación final y capturas | Diccionario sincronizado con pantallas; bitácora de IA completa |
| v2 | P12 | Aplicar CAMBIOS_v2 (D1–D16) al código existente | Matriz de `docs/CAMBIOS_v2.md` con estado por decisión; pruebas en verde |
| v2 | P13 | Evaluador de conversación con `data/eval/casos_conversacion.json` | Reporte con sensibilidad R4 por nivel; inminente = 100 % |
| v3 | P14 | IA conversacional: Cochi y clasificador con modelo comercial | Paso 0 hecho el 24/11 (evaluación A, B y C; elegida B, provisional); la integración pasó a P16 |
| v3 | P15 | Plática por voz: voz a texto (Whisper) y voz de Cochi en un servicio propio | Un turno por voz de punta a punta en el celular; léxico de crisis evaluado después de transcribir; ningún audio guardado |
| v3 | P16 | Cochi con IA (Claude), voz de Cochi por oraciones y guion con 8 variantes por señal | Plática con IA y voz de punta a punta en el celular; sin IA, el guion no repite frases; léxico 33/33; gasto dentro del tope; ningún texto guardado |
| v3 | P17 | Pantalla de administración: estado, interruptores, usuarios, uso y conteos | Solo el rol Administración entra; apagar la IA desde ahí cambia la siguiente plática; ninguna cifra lleva texto de pláticas |
| v3 | P18 | Notas de la prueba del 26/11: preguntas de crisis más humanas y graduales, error al agregar un familiar en la configuración inicial, app con aspecto final (persona mayor más simple, familiar más moderno, panel del familiar con al menos 3 gráficas interactivas y la descripción de eventos) | Por definir en su plan (las preguntas de crisis, con especialistas: `DECISIONES_PENDIENTES.md` §H) |

**Fuera de alcance** (anotar en "Futuro"): notificaciones push, despliegue en nube, integración SIPC-AM, DSS,
ubicación/actividades cercanas. (El modelo de lenguaje y el reconocimiento de voz entraron con P14 y P15.)

Tiempo estimado con Claude Code: 6–9 sesiones de trabajo de 2–3 h.

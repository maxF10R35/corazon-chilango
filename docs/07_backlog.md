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
| v4 | P17 | APK instalable en la red local (y el error #38 al agregar un familiar) | El APK instalado platica por voz con Cochi contra la computadora por Wi-Fi; escenarios 1–5 desde el teléfono; la dirección del servidor se cambia sin recompilar |
| v4 | P18 | Pantalla de administración: estado, interruptores, usuarios, uso y conteos; la persona ve cuando Cochi usa IA | Solo el rol Administración entra (con contraseña); apagar la IA desde ahí cambia la siguiente plática para todos; las cifras quedan en la base y ninguna lleva texto de pláticas; la persona ve el aviso de IA |
| v4 | P19 | Rediseño, panel del familiar, preguntas de crisis graduales y medicamentos: persona mayor más simple, familiar más moderno, panel con al menos 3 gráficas interactivas y eventos, alta de medicamentos con aviso a la hora, APK nuevo (#37, #39, #40) | Preguntas en tres pasos y crisis al protocolo en el mismo turno; 3 gráficas con versión en texto y leyenda; eventos sin texto; un medicamento propuesto solo se activa con la persona; el aviso suena en el APK; evaluador 33/33 |
| v4 | P20 | Ajustes del celular (prueba del 28/11): hora del medicamento escrita a mano y con botones, teléfono de 10 dígitos al agregar un contacto, el teclado ya no tapa lo que se escribe, agregar rasgos a la ficha (#41–#44); alarmas exactas se quedan como están (#45) | En el APK: la hora escrita guarda el medicamento; un contacto con 10 dígitos se agrega; la caja enfocada queda arriba del teclado en Platicar, el alta de contacto y la ficha; la persona agrega un rasgo y el que propone el familiar solo llega a Cochi con su «Sí» |
| v4 | P21 | Cuentas y modo real (red local): un usuario por persona; registro por la persona mayor o por un familiar/cuidador; PIN de 8 dígitos (persona) y correo y contraseña (familiares); sesión guardada hasta cerrarla; hora real con revisión de plazos cada minuto; sin Panel de demo; aviso de privacidad (borrador); respaldos (`docs/01` §9) | Con `MODO=real`: la persona y un cuidador se registran y entran desde el APK; el cuidador no ve nada hasta que ella acepta el aviso y lo autoriza; la sesión sigue al reabrir la app; un plazo vence solo, con la hora real; `X-Demo-User` y `/demo/*` no funcionan; la demo (`MODO=demo`) y sus pruebas siguen iguales |
| v4 | P22 | Ajustes de la prueba en modo real (28/11): el aviso a Violeta que no llegó (#54), alertas más rápidas (#53), actualizar deslizando en todas las vistas (#56), «Llamar» y «Pedir que me llame» en Mi familia (#55), teléfonos de 10 dígitos sin +52 y cualquier celular (#57), frases de acompañamiento después del aviso de crisis (#58) | En el APK: el aviso por nombre llega al familiar; deslizar actualiza; desde Mi familia se marca y se pide la llamada (R1); un celular real de 10 dígitos se acepta; después del aviso de crisis Cochi no repite y la guía de seguridad vuelve solo cuando el léxico detecta crisis; evaluador 33/33. **La prueba en el APK pasa al inicio de P23** (decisión del usuario, 28/11): en P22 se verifica con las pruebas de la API, de la app y en pantalla |
| v4 | P23 | Prueba de P22 en el teléfono (APK 0.5.0), avisos push (Firebase Cloud Messaging, sin datos de la persona) y correo real (código de invitación y «Olvidé mi PIN» por correo); correos reales para probar con los del equipo | La prueba de P22 en el teléfono anotada; con Firebase configurado, un aviso push llega al teléfono del familiar cuando se le notifica una alerta; el código de invitación y el de recuperar el PIN llegan por correo; sin configuración, todo funciona como en P22; ningún aviso ni correo lleva texto de pláticas |
| v4 | P24 | Baja por fallecimiento (`docs/06` §B.2): elegir en vida borrar o dejar un resumen; «Resumen por fallecimiento» tras 7 días sin platicar; verificación del acta por Coordinación sin copia; cierre de alertas; entrega del resumen o aviso de borrado; borrado a los 30 días | Por definir en su plan |

**Fuera de alcance** (anotar en "Futuro"): despliegue en nube, integración SIPC-AM, DSS,
ubicación/actividades cercanas. (El modelo de lenguaje y el reconocimiento de voz entraron con P14 y P15.)

Tiempo estimado con Claude Code: 6–9 sesiones de trabajo de 2–3 h.

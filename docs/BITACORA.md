# Bitácora del proyecto

Una entrada por fase o sesión de trabajo. La sección "Uso de IA" sirve para la declaración que pide el docente.

## Plantilla

### AAAA-MM-DD · Fase N · título corto
- **Hecho**:
- **Decisiones** (y por qué):
- **Decisiones pendientes** (para el equipo/docente):
- **Pruebas**: `pytest` N pasan · `check_lenguaje` OK/errores
- **Uso de IA**: herramienta (Claude Code), prompt usado (`prompts/Pxx`), qué generó, qué revisó/corrigió el equipo.

---

### 2026-11-18 · Fase 0 · Reconocimiento y cambio de requisito: niveles de alerta y jerarquía
- **Hecho**: reconocimiento P00 (resumen, transiciones, entidades por escenario, 10 contradicciones y 14 huecos).
  Con las respuestas del equipo se actualizaron `docs/01`–`06`, `tools/lenguaje_prohibido.json`, la semilla
  (`config_reglas.json` con niveles y escalamiento, `seed.json` con `orden` y Elena como usuaria de demo,
  `conversacion_guion.json` sin preguntas de aviso) y los prompts P03, P04, P05, P07, P08 y P09. Todavía no hay código.
- **Cambio de requisito** (lo pidió el equipo):
  - Niveles de alerta: 1 (24 h) = R1, R3; 2 (6 h) = R2; 3 (1.5 h) = R4. La regla 3 de CLAUDE.md se mantiene.
  - Tolerancia: 1 h menos por cada salto de persona en la cadena, con mínimo de 30 min (`01` §6).
  - Una sola alerta abierta por persona; el nivel solo sube y el plazo se reinicia al subir.
  - Jerarquía de contactos (`Vinculo.orden`, sin dos principales). Nueva acción "No puedo atender": pasa la alerta
    al siguiente sin crear un estado nuevo. Si solo vence el plazo, quienes ya la recibieron la siguen viendo y
    pueden atenderla.
  - R1 sin confirmación. El asistente nunca pregunta si avisar; el aviso a la persona es un banner discreto.
  - Sin consentimiento no se crea ninguna alerta, tampoco R4; solo el mensaje de apoyo.
  - Tras revocación el familiar solo ve el aviso de revocación. Con permiso vencido, solo un aviso con instrucciones.
  - Coordinación ve el teléfono únicamente en `Pendiente de seguimiento humano`.
  - Confianza baja: se guarda la etiqueta con confianza `baja` y se muestra "inconcluso".
  - Moda por sesión y por día. El familiar ve la confianza solo en el resumen semanal, no en las barras por día.
  - Una `Sesion` por plática. Continuidad y R2 cuentan días con plática.
  - Nuevos campos: `Sesion.regla_alerta` (`0`/R) + `alerta_id`, `Alerta.nivel`, `Alerta.posicion_cadena`,
    `Vinculo.parentesco` y `Vinculo.orden`.
  - Textos: "me contó"; "Toque y hable"; "pidió ver su resumen".
- **Decisiones** (interpretaciones tomadas, revisables):
  - "Nivel de alerta 0 o algún R" se modeló como `Sesion.regla_alerta`. El número 1–3 vive en `Alerta.nivel` para
    que el nombre no tenga dos significados.
  - Ya existía una tabla para guardar las alertas (`Alerta`); se le agregaron campos, no se creó otra.
  - Texto sin consentimiento: "Le notificaré a su familiar para que le ayude a activar de nuevo sus permisos". Se
    ajustó la redacción propuesta porque el familiar no puede modificar consentimientos (`03`); solo la persona los activa.
  - El aviso de permiso vencido sale de `Consentimiento.vence_en`, no de las sesiones, para no revelar si la persona platicó.
  - Al subir de nivel, la alerta se queda con quien la tiene en ese momento; no regresa a la persona 1.
  - Quien marca "No puedo atender" conserva la alerta en solo lectura.
  - Si la persona aprueba una solicitud de acceso, el familiar pasa a `aceptado` al final de la jerarquía.
  - Botón de demo "Ir al próximo vencimiento", porque los plazos ya no son múltiplos de 24 h.
  - Se agregan "colapso", "desesperad" y "síntoma" a la lista de lenguaje prohibido.
- **Decisiones pendientes** (para el equipo/docente):
  - Etiquetas visibles de nivel: propuestas "Conviene platicar pronto / Conviene actuar hoy / Atender cuanto antes".
  - Justificar ante el docente los plazos 24 h / 6 h / 1.5 h y la reducción de 1 h por salto, como se hizo con "3 de 5".
  - Estado del vínculo al **rechazar** una solicitud (propuesta: `revocado` con motivo).
  - Horario de cobertura de Coordinación: en el Escenario 2 la alerta le llega el lunes a las 20:05, fuera del
    horario lun–sáb 9:00–19:00. Falta definir qué muestra el sistema en ese caso.
  - Clasificador: coincidencia por palabra completa o prefijo, sin acentos; "gusto" aparece en dos señales;
    `confirmacion_si/no` quedan solo para confirmar la revocación por voz.
- **Pruebas**: no aplica (sin código). `check_lenguaje` no aplica (no existe `app/src`).
- **Uso de IA**: Claude Code con `prompts/P00_reconocimiento.md`. Generó el reconocimiento, las preguntas y la
  redacción de los cambios en `docs/`. El equipo respondió las preguntas y definió niveles, plazos y jerarquía.

### 2026-11-18 · Fase 1 · Esqueleto del monorepo
- **Hecho**:
  - Código previo copiado de `mytodo` (React Native CLI 0.87) a `_legacy_adultcare/`, sin `node_modules`, `.git`,
    artefactos de compilación ni `debug.keystore`.
  - `api/`: FastAPI con `GET /health`, CORS (localhost:8081 + origen LAN opcional), configuración con
    pydantic-settings, conexión SQLModel/SQLite sin tablas, `Dockerfile` y `compose.yaml`.
  - `app/`: Expo SDK 58 + TypeScript + web; `src/copy/es-MX.ts` (APP_NAME), `src/theme`, `src/api/client.ts` y
    pantalla temporal que muestra el estado de `/health`.
  - README de arranque (WSL y PowerShell, emulador, celular, APK), `.vscode/extensions.json`, `.gitignore`.
- **Decisiones** (y por qué):
  - API con **Docker** como opción probada: en WSL faltaba `python3-venv` (requiere sudo), el instalador remoto de
    `uv` fue bloqueado por permisos y después `uv` no apareció en WSL. `requirements.txt` sirve igual para venv o uv.
  - `httpx2` en lugar de `httpx` para el TestClient (Starlette 1.x marca `httpx` como obsoleto).
  - Plantilla `blank-typescript` sin Expo Router: P01 no pide navegación; la librería se decide en P06.
  - Se quitaron `AGENTS.md`, `LICENSE` y `.claude/settings.json` de la plantilla de Expo: el primero exige Expo Router
    en `src/app/` (contradice CLAUDE.md §2) y el último activaba un plugin no solicitado.
  - `app.config.ts` toma el nombre de `APP_NAME` (regla 11); por eso `tsconfig` permite importar con extensión `.ts`.
  - Del código previo se reutiliza la paleta (`src/theme`); la pantalla principal se adaptará en P07.
    Texto blanco sobre naranja da 2.7:1 (no AA): en botones naranjas el texto es oscuro (6.2:1).
  - `APP_NAME` existe también en `api/app/config.py`: son dos lenguajes y no pueden compartir la constante.
- **Decisiones pendientes** (para el equipo/docente):
  - APK para la defensa: EAS Build (nube, cuenta gratuita de Expo) vs. compilación local con Android Studio. Propuesta: EAS en P10.
  - `npm audit`: 3 avisos moderados en `minimatch` vía `@expo/fingerprint` (herramienta de desarrollo, no llega a la
    app). No se aplica `audit fix --force` porque baja versiones de Expo; revisar al actualizar el SDK.
  - El HTML web de Expo trae "You need to enable JavaScript to run this app." en inglés (solo visible sin JS);
    traducirlo con `app/public/index.html` en P06.
  - ESLint no se configuró todavía (`npx expo lint` lo instala); hacerlo en P06 junto con la revisión de lenguaje.
- **Pruebas**: `pytest` 4 pasan (en contenedor) · `tsc --noEmit` OK · `expo-doctor` 20/20 · `check_lenguaje` 0 errores
  en `app/src` · Chrome sin ventana sobre `expo start --web` muestra "✓ Conectado: ok · Modo: demo".
- **Uso de IA**: Claude Code con `prompts/P01_esqueleto.md`. Generó el esqueleto, la configuración y la verificación;
  el equipo aportó la ubicación del código previo y eligió el entorno de Python.

### 2026-11-18 · Fase 2 · Modelos de datos y semilla
- **Hecho**:
  - `app/models/`: `enums.py` (incluye los 8 estados de alerta), `crm.py` (Persona, Familiar, Vinculo,
    Consentimiento, Coordinador) y `tps.py` (Sesion, EventoTecnico, Alerta, EventoAlerta, AccionFamiliar,
    Medicamento, TomaMedicamento). Los enums se guardan por su valor ("En revisión"), no por su nombre.
  - `domain/clock.py`: reloj simulado (`ahora`, `adelantar`, `fijar`, `reiniciar`) que arranca en `reloj_inicio`.
  - `domain/consentimientos.py`: vigencia calculada con el reloj.
  - `seed.py`: `cargar_semilla` borra, recrea y carga `seed.json` resolviendo las fechas relativas; crea el
    `EventoTecnico` `solicitud_acceso` de Roberto.
  - `POST /demo/reset` y `GET /demo/usuarios`, registrados solo con `MODO=demo`. SQLite con llaves foráneas activas.
- **Decisiones** (y por qué):
  - Aprobadas en el plan: `Consentimiento.id` autonumérico (clave técnica); `Vinculo` identificado por la
    pareja persona + familiar; `Consentimiento.vigente` se guarda tal cual y la vigencia real se calcula
    (marcado, no revocado y `vence_en` posterior al reloj).
  - **Ajuste a lo aprobado**: las fechas llevan zona horaria en lugar de ser "sin zona en hora de CDMX".
    SQLModel 0.0.50 exige fechas con zona, las guarda en UTC y las devuelve con zona; el reloj las expresa en
    CDMX (−06:00). Es más seguro al comparar plazos. Consecuencia: al abrir `demo.db` las horas se ven en UTC
    (la sesión de Luis de las 18:30 aparece como 00:30 del día siguiente).
  - El reset borra y recrea las tablas: simple y tolera cambios de esquema durante el desarrollo (solo demo).
  - Prueba que impide usar la hora real fuera del reloj (`datetime.now`, `utcnow`, `date.today`, `time.time`).
- **Decisiones pendientes**: ninguna nueva.
- **Pruebas**: `pytest` 28 pasan (salud y CORS 4, reloj 9, semilla 12, demo 3) · verificado contra el servidor:
  `POST /demo/reset` devuelve los conteos y `sesion` no tiene columnas de texto libre.
- **Uso de IA**: Claude Code con `prompts/P02_modelos_y_semilla.md`. Generó modelos, reloj, carga de semilla y
  pruebas; el equipo aprobó las claves técnicas, la vigencia calculada y el manejo de zona horaria.

### 2026-11-18 · Fase 3 · Dominio: reglas, máquina de estados, plazos y permisos
- **Hecho** (pruebas primero, aprobadas por el equipo antes de implementar):
  - `domain/estados.py`: máquina de estados con `transicionar` y `TransicionInvalida`; reasignación por la
    jerarquía, casos sin alterno y sin consentimiento de escalamiento, subida de nivel sin cambio de estado.
  - `domain/clasificacion.py`: moda por sesión y por día con sus desempates; días en hora de CDMX.
  - `domain/reglas.py`: R1–R4 con nivel desde la configuración, R2 por días con plática, R3 con pausa y sin
    repetirse, "una sola alerta abierta" (sube de nivel o agrega evidencia).
  - `domain/plazos.py`: `tolerancia`, `vence_en`, `revisar_reloj` (vencimientos en orden y a su hora + R3; idempotente).
  - `domain/permisos.py`: `puede(actor, accion, recurso)` con la matriz de docs/03.
  - Apoyo: `config_reglas.py` (lee `config_reglas.json`), `cadena.py` (jerarquía), `contexto.py` (datos de una persona).
- **Decisiones** (interpretaciones fijadas por las pruebas y aprobadas):
  - La confianza de una sesión o un día es la moda de las confianzas de la etiqueta ganadora.
  - Con un salto grande del reloj, cada vencimiento se registra a la hora en que ocurrió y el plazo de la siguiente
    persona empieza ahí (+24 h de golpe → Marco desde las 15:00 y Coordinación desde las 20:00).
  - R3 no se repite hasta que haya una plática nueva; si nunca platicó, cuenta desde que otorgó el permiso.
  - Atender (Llamé/Visité) con nota opcional; descartar exige motivo.
  - Solo se "abre" una alerta en estado Notificada (no existe "En revisión" para quien la recibe en "Sin respuesta").
  - Con varias reglas a la vez se aplica primero la de mayor nivel; la sesión guarda la primera regla a la que aportó.
- **Decisiones pendientes** (para el equipo/docente):
  - ~~Si se cumple una regla y la persona no tiene ningún familiar aceptado~~ → **resuelto por el equipo
    (2026-11-18)**: solo el nivel 3 va directo a Coordinación (con consentimiento de escalamiento); niveles 1 y 2
    no crean alerta y la conversación sigue con apoyo. Implementado con 4 pruebas nuevas (184 en total).
  - ~~La R3 se crea a la hora de la revisión~~ → **aceptado por el equipo**.
- **Pruebas**: `pytest` 180 pasan (152 nuevas: estados, reglas, plazos, permisos, clasificación y cadena).
  Prueba de mutaciones: se rompieron 10 reglas a propósito en una copia y todas fueron detectadas; una sobrevivía
  al inicio (Coordinación sin consentimiento de escalamiento) y se agregó la prueba que faltaba.
- **Uso de IA**: Claude Code con `prompts/P03_dominio_reglas_estados.md`. Generó pruebas e implementación; el equipo
  aprobó las pruebas y las interpretaciones antes de implementar.

### 2026-11-19 · Cambio de requisito v2 · Integración del paquete de los ejercicios con Cochi
- **Hecho**: revisión completa de `corazon-chilango-v2.zip` (46 archivos: docs 08 y 09, D1–D16, léxicos con patrones,
  diccionario regional, apodos, guion de Cochi, Don Frank, 33 casos de evaluación, P12, P13, prompts de IA).
  Se integró a mano sobre la versión del 18/11 porque el paquete se hizo sobre el kit original y copiarlo encima
  revertía las decisiones de ese día. Copiados tal cual: `docs/08`, `docs/09`, `docs/CAMBIOS_v2.md`, `lexico_crisis.json`,
  `lexico_clasificador.json`, `diccionario_regional.json`, `apodos.json`, `data/eval/`, `tools/eval_lexico_crisis.py`,
  P12, P13, `prompts/conversacion/`, `/evaluar-conversacion`. Integrados: `docs/01`–`07`, `CLAUDE.md`,
  `conversacion_guion.json`, `lenguaje_prohibido.json`, líneas "IMPORTANTE (v2)" en P02–P09. No copiado: `INSTALAR_v2.md`.
- **Decisiones del equipo** (detalle en `CAMBIOS_v2.md` §Integración): R4 alta = nivel 3 y R4 inminente = nivel 4
  (15 min, aviso simultáneo, Coordinación desde el inicio, sin flecha nueva); R5 aparte (72 h); R4 alta primero al
  contacto para momentos difíciles; en crisis Cochi dice que avisó, fuera de crisis banner; R1 se confirma en la
  plática + banner, solo se pregunta para aclarar a quién, nunca se ofrece avisar; excepción de crisis con
  `aviso_en_crisis` y revocación que no cierra R4.
- **Decisiones del asesor**: estados de Vinculo v2 conservando `orden`; caso C (alta por voz) solo en configuración
  inicial o Ajustes; textos nuevos `crisis.*_sin_aviso`, `revocacion.*`, `R1.sin_familiares`; R4 alta sobre una
  alerta abierta se queda con quien la tiene.
- **Decisiones pendientes**:
  - ~~Sin familiares: ¿R4 nivel 3 también va a Coordinación?~~ → **resuelto por el equipo (19/11)**: desde el nivel 3.
  - `config_reglas.json` y `seed.json` (Don Frank, Chava, Toño, consentimientos v2) se integran en P12 junto con el código.
  - Validación con especialistas: léxico de crisis, textos de crisis (incluidos los nuevos `*_sin_aviso`), diccionario
    regional, metas de evaluación. Falta un conjunto de evaluación reservado.
- **Pruebas**: `pytest` 184 pasan (sin cambios de código) · `tools/eval_lexico_crisis.py` 33/33, meta de R4 inminente
  cumplida · `check_lenguaje` 0 errores en el guion.
- **Uso de IA**: Claude Code revisó el paquete, comparó cada archivo contra el kit original (`b8309a8`) para aislar los
  cambios de v2 y redactó la integración; el equipo decidió los 4 choques con sus decisiones del 18/11.

### 2026-11-19 · P12 paso 1 · Modelos y semilla v2
- **Hecho**: enums v2 (`invitado`, `aviso_en_crisis`, `domicilio_emergencia`, R5, nivel 4, `agregue_contacto`,
  `llamo_911`, subseñal, ficha); `Persona` con contacto para momentos difíciles y domicilio de emergencia;
  `Familiar` con correo y apodos; `Vinculo` con `alta_por` y `confirmacion_verbal_en`; tablas `TokenActivacion` y
  `RasgoFicha`; `Sesion` con subseñales, apertura, cierre y malestar físico; `Alerta` con `familiar_objetivo_id` y
  nivel opcional (R5 no tiene nivel). `config_reglas.json` y `seed.json` integrados (Don Frank, Salvador, Toño).
- **Decisiones**:
  - Equipo (19/11): sin familiares, la alerta va a Coordinación **desde el nivel 3**. El código decía "el nivel máximo",
    que con el nivel 4 habría dejado fuera al 3: ahora dice nivel 3 explícitamente.
  - Solo un vínculo `autorizado` entra a la jerarquía y recibe datos (semántica v2); se adelantó a este paso para que
    semilla y dominio no quedaran desalineados.
  - `subsenales` se guarda como lista JSON, pero el cargador solo acepta valores de la enumeración `Subsenal`.
- **Pruebas modificadas (avisado al equipo)**: conteos de la semilla, jerarquía con `autorizado`, versión
  `demo-reglas-0.2`, columnas nuevas de `sesion`; `nivel_de` ya no recorre R5 (prueba nueva:
  `test_r5_no_tiene_nivel_de_bienestar`). Fábricas de prueba: vínculo por defecto `autorizado`.
- **Pruebas**: `pytest` 192 pasan (8 nuevas: Frank y Toño, domicilio solo con consentimiento, `aviso_en_crisis`,
  correos y apodos, ficha, subseñales cerradas, contacto activado sin autorizar fuera de la jerarquía).
- **Uso de IA**: Claude Code con `prompts/P12_cambio_requisito_v2.md` (paso 1 del plan aprobado).

### 2026-11-19 · P12 paso 2 · Dominio v2 (R4 en dos niveles, R5, contacto difícil, excepción de crisis)
- **Hecho** (pruebas primero, mostradas al equipo antes de implementar):
  - `estados.py`: evento interno `ESCALAR_A_COORDINACION` (R4 inminente), sin estado nuevo: recorre
    `Sin respuesta → Pendiente` en el mismo momento y deja a toda la familia como notificada.
  - `plazos.py`: nivel 4 = 15 min (el mínimo de 30 min ya no alarga un plazo más corto); R5 con 72 h y la misma
    reducción por salto; `revisar_reloj` usa la cadena propia de cada alerta.
  - `reglas.py`: R4 alta (nivel 3) e inminente (nivel 4) con `aviso_en_crisis`; R4 alta empieza en el contacto para
    momentos difíciles (familiar o Coordinación); R1 dirigida al familiar nombrado; R5 aparte con el nombre
    confirmado en su motivo; R1 con alerta abierta notifica también al nombrado; sin familiares desde el nivel 3.
  - `contexto.py`: `cadena_para(alerta)`, `contacto_dificil()`, `familiares()`; la alerta abierta de bienestar
    excluye R5.
  - `permisos.py`: casos 4 y 8–11 de docs/03, contacto difícil, excepción de crisis tras revocar, ficha, altas,
    domicilio y 911. `revocacion.py` nuevo: cierra R1/R2/R3/R5, no R4.
- **Decisiones del equipo (19/11)**: R1 con alerta abierta → el familiar nombrado también la recibe; R5 guarda solo el
  nombre confirmado.
- **Decisiones del asesor** (fijadas por pruebas): contacto difícil no autorizado → empieza en el orden 1; contacto
  difícil = Coordinación → directo a Coordinación sin notificar todavía a la familia; la llamada al 911 se registra
  aunque no haya consentimiento de domicilio; R4 requiere `aviso_en_crisis` (con `compartir` pero sin aviso no hay alerta).
- **Pruebas modificadas (avisado al equipo)**: `test_r4_es_nivel_3` ahora con `aviso_en_crisis` (v2 lo exige).
- **Pruebas**: `pytest` 237 pasan (45 nuevas). Mutaciones: 10 reglas nuevas rotas a propósito, todas detectadas
  (una sobrevivía al inicio — domicilio con consentimiento retirado — y se agregó su prueba).
- **Uso de IA**: Claude Code con `prompts/P12_cambio_requisito_v2.md` (paso 2 del plan aprobado).

### 2026-11-21 · Fase 4 · Pipeline de sesión, Cochi y privacidad (P04 + v2)
- **Hecho**:
  - Capa 1 `domain/lexico_crisis.py`: igual a la referencia de v2 (33/33 casos del conjunto de evaluación).
  - Capa 2 `domain/clasificador.py` + `intenciones.py`: palabras clave con reglas de contexto (contraste ×2,
    negación a 3 palabras, negación anulada, "inquieto" positivo, chilanguismos, fe, malestar físico con atribución,
    percepción de carga → soledad media). `ClasificadorLLM` preparado sin implementar.
  - `domain/familiares.py`: casos A, B, D por nombre, apodo (`apodos.json`) o parentesco.
  - Capa 3 `conversation/guion.py` (reacción + tema) y `crisis.py` (protocolo con textos fijos); capa 4
    `filtro_salida.py` (lenguaje prohibido, promesas, dosis).
  - `conversation/sesiones.py`: memoria sin texto; R1 confirmada en la plática, R5 con confirmación, crisis con o sin
    `aviso_en_crisis`, revocación por voz en dos pasos, apertura/cierre/subseñales/malestar en la sesión.
  - `POST /sesiones/iniciar`, `/{id}/turno`, `/{id}/terminar` con `X-Demo-User`; errores 422 sin el texto enviado.
- **Decisiones** (aprobadas en el plan de P04 o tomadas al implementar):
  - Duración con tiempo real transcurrido (el reloj simulado no avanza durante la plática).
  - Evento técnico de "sin consentimiento" al iniciar la plática; si revoca a mitad, al terminar no se guarda la sesión.
  - R1 sin mencionar a nadie ("avísale que me hable") va al orden 1.
  - Se agregaron "me hablara" y "me llamara" a las frases de R1 de `lexico_clasificador.json` (Escenario 7; ningún caso
    de evaluación las usa).
  - Textos nuevos del guion: `cierre_sin_guardar`, `respaldo`, `sin_consentimiento_reaccion`.
- **Auditoría de privacidad** (`/verificar-privacidad`): sin texto en BD, logs, respuestas, memoria ni errores 422.
  Hallazgos: (2) palabras comunes tomadas como nombre en R5 y (3) pláticas abandonadas en memoria → **corregidos** con
  pruebas. (1) Nombres hacia un proveedor de IA → el equipo pidió conservar nombres y apodos protegidos; se resolvió
  con **seudonimización reversible** (`domain/seudonimos.py`: fichas `[PERSONA]`, `[FAMILIAR_n]` + parentesco; la tabla
  solo vive en memoria). Cifrar no sirve para este caso porque el modelo necesita leer el texto en claro.
- **Decisiones pendientes** (para el equipo/docente):
  - (Hallazgo 4) docs/02 dice que no se guardan rasgos inferidos sin confirmar, pero v2 guarda los `propuesto` para que
    el familiar los revise (4 en la semilla). El cifrado no resuelve la contradicción (seguirían guardados): queda
    **pospuesto** hasta que el equipo decida entre guardarlos como propuesta borrable o no guardarlos.
  - Cifrado en reposo de nombres, apodos, teléfonos y domicilio en la BD: medida para producción, no para la demo con
    datos ficticios.
  - "padre" en el léxico de alegría también significa "papá": validar el léxico con hablantes de CDMX.
- **Pruebas**: `pytest` 377 pasan · `check_lenguaje` 0 errores (guion y `app/src`) · `eval_lexico_crisis` meta cumplida.
  Verificado contra el servidor: Luis con "Me siento solo, nadie me visita" → R2 nivel 2 `Notificada` a Ana, banner
  al cerrar, 0 líneas de log con el texto.
- **Uso de IA**: Claude Code con `prompts/P04_pipeline_sesion_conversacion.md` y `/verificar-privacidad`; el equipo
  aprobó el plan, decidió R1 con alerta abierta, el nombre en R5 y la protección de nombres hacia la IA.

### 2026-11-21 · P13 · Evaluador de conversación
- **Hecho**: `api/tests/eval/` con
  - `test_eval_r4.py` (estricta): los 33 casos con su contexto de sesión → 33/33 (alta 8/8, inminente 3/3, ninguno 22/22).
  - `test_eval_clasificador.py` (mide): acuerdo de señal 10/15, intención 9/10, temas 6/6, subseñales 2/3,
    "no debe" 1/1; los 7 desacuerdos se marcan `xfail` y se guardan en `tests/eval/reportes/` (JSON con fecha y
    versiones; solo IDs de caso, nunca frases; ignorado por git).
  - `test_eval_comportamiento.py`: reproduce las 4 pláticas de Frank con el servicio real; 41 verificaciones (textos
    solo del guion en crisis, rechazo de métodos si y solo si hay pedido, Línea de la Vida ≤ 2, cierre en crisis sin
    cerrar la alerta, retractación sin efecto, filtro de salida) y una verificación por cada "debe / no debe" del
    conjunto; si aparece una expectativa sin verificación, falla.
  - `test_eval_llm.py`: preparado detrás de `EVAL_LLM=1`; se salta mientras `ClasificadorLLM` no exista.
  - `/evaluar-conversacion` ajustado para Docker.
- **Decisiones**:
  - Equipo: **pregunta directa fuera de crisis** cuando la plática se vuelve sensible o aparece una frase sensible,
    una vez por plática y sin alerta (casos S3-T2 y S4-T2).
  - Asesor (protocolo docs/08 §4): mientras dure el nivel inminente, cada turno repite la guía de seguridad (S4-T5).
  - No se ajustó el léxico con estos casos (el conjunto lo advierte: inflaría el resultado).
- **Decisiones pendientes**: desacuerdos del clasificador para revisión con especialistas y hablantes de CDMX —
  "me muero de risa" y "comimos rico" no suman alegría; "nomás les doy lata" no es percepción de carga; S1-T3 da
  alegría en lugar de nostalgia; S3-T5 `queja_autonomia` solo la detectaría la IA. Falta un conjunto reservado.
- **Pruebas**: `pytest` 454 pasan, 7 xfail (desacuerdos medidos), 1 saltada (IA). Mutaciones en la suite de
  evaluación: 5 reglas de comportamiento rotas a propósito, todas detectadas.
- **Uso de IA**: Claude Code con `prompts/P13_evaluador_conversacion.md`; el equipo aprobó el plan y la regla de la
  pregunta directa.

### 2026-11-21 · Fase 5 · API por rol (P05 + v2)
- **Hecho** (4 pasos, un commit cada uno):
  - **A**: `X-Demo-User` → actor con rol; `exigir()` responde 403 con motivo en español. `/auth/demo`, Panel de demo
    (`/demo/reloj`, `/demo/reloj/proximo-vencimiento`, `/demo/bitacora`, `/demo/reset`, solo para el usuario DEMO);
    `servicios/reloj.py` aplica vencimientos y R3 y guarda los eventos.
  - **B**: `/personas/{id}` (resumen, pausa, consentimientos, vínculos, solicitudes, contactos, medicamentos) y
    `/familiar/personas`. D10: alta con correo, token de un solo uso (en la BD solo su hash), buzón simulado
    (`/demo/enlaces`), `/contactos/activar` y autorización por voz con Cochi.
  - **C**: `/alertas` por rol (lista, detalle, abrir, acciones), "Solicitar apoyo humano", `/mis` (tendencia,
    continuidad, pendientes, línea base, evolución), "Mis señales" con "No era así" y ficha de conversación.
  - **D**: los 11 casos de docs/03 en `tests/test_casos_docs03.py`. Los escenarios 1–9 de docs/05 por la API: 3, 6, 8 y 9
    en `tests/test_api_escenarios.py`; los demás en `test_api_alertas.py` y `test_api_crm.py`. `docs/API.md` se genera
    con `scripts/generar_api_md.py`: recorre la demo y documenta los 40 endpoints, cada uno con su rol y una respuesta
    real. Si un endpoint queda sin documentar, `test_api_md.py` falla.
- **Decisiones** (aprobadas en el plan de P05):
  - La API entrega datos, no frases; la app arma los textos con `es-MX.ts` (salvo la conversación, que sale del guion).
  - Ficha: solo los rasgos de la semilla (ver, editar, confirmar, rechazar, borrar); sin "Generar propuesta" hasta
    resolver el hallazgo 4.
  - "Solicitar apoyo humano": la alerta de bienestar abierta pasa a Coordinación de inmediato. Responde 409 si no hay
    alerta abierta o si no hay consentimiento de escalamiento.
  - Línea base (D12): compara los últimos 7 días con el promedio semanal de los días anteriores. Se informa si la
    diferencia es de 1 día o más, y pide al menos 14 días con plática. Para eso Carmen tiene 14 días ficticios más
    (de hace 7 a hace 20 días).
  - "La plática le ayudó" (D14): pláticas que abrieron con señal difícil y cerraron con tranquilidad, alegría o nostalgia.
  - Asesor: lo marcado "No era así" no cuenta en el MIS ni en R2.
  - Tras revocar, la lista de alertas del familiar solo muestra una R4 que haya recibido. Se corrigió en el paso C: antes
    abría la lista completa.
- **Decisiones pendientes** (para el equipo/docente):
  - "Solicitar apoyo humano" usa las mismas flechas que R4 inminente (docs/01 §4). Por eso el resto de la familia
    queda como "ya la recibió" y puede verla y registrar acción. En el ejemplo de `docs/API.md`, Toño aparece en la R1
    de Frank aunque solo Salvador pidió apoyo. ¿Se quiere así, o solo Coordinación debe recibirla?
  - Escenario 8, paso 3: Cochi todavía no confirma los rasgos por voz. Por ahora la persona los confirma con
    `POST /personas/{id}/ficha/{rasgo}/confirmar`; la confirmación por voz queda para P07.
  - Siguen abiertas: hallazgo 4 (rasgos `propuesto`), etiquetas visibles de los niveles, justificación de los plazos,
    horario de Coordinación, validación del léxico y de los textos de crisis, conjunto reservado de evaluación.
- **Pruebas**: `pytest` 557 pasan, 7 xfail, 1 saltada · `check_lenguaje` 0 errores (`app/src` y `docs/API.md`).
  `docs/API.md` sale idéntico en dos corridas.
- **Uso de IA**: Claude Code con `prompts/P05_api_permisos_bitacora.md`. El equipo aprobó el plan por pasos (A–D) y las
  decisiones de la línea base, de "No era así" y del apoyo humano. Claude generó el código, las pruebas y el script de
  `docs/API.md`.

### 2026-11-21 · Fase 6 · App base: tema, textos, entrada por perfil, permisos y configuración con Cochi (P06 + v2)
- **Hecho** (4 pasos, un commit cada uno):
  - **A · API para D13**:
    - Endpoints nuevos: contacto para momentos difíciles (familiar autorizado, o Coordinación con su aviso),
      domicilio de emergencia (solo con su permiso) y respuestas del formulario de la ficha (`confirmado`).
    - `GET /personas/{id}` agrega `configuracion_pendiente`.
    - Un «no» queda como fila sin otorgar.
    - Doña Chelo (P-0044) entra a la semilla en su primer uso (escenario 10).
  - **B · Base de la app**:
    - Tema con paleta normal (AA) y de alto contraste (7:1); Nunito a 20 pt para la persona mayor y 18 pt en general.
    - Botones de 64 y 56 dp.
    - `es-MX.ts` con `ASSISTANT_NAME`, estados, niveles y textos fijos.
    - Cliente con `X-Demo-User` y errores en español.
    - Componentes accesibles: botón grande, tarjeta, chips con texto e ícono, leyenda, SOS, Escuchar y encabezado.
  - **C · Entrada y navegación**:
    - Perfil (paso 1 de 2) y usuario de prueba (paso 2 de 2), con el teléfono +52 solo de muestra y el aviso
      «Acceso simulado con datos ficticios».
    - Pestañas por perfil; pantallas provisionales para P07–P09; Panel de demo con el estado del servidor.
  - **D · Permisos y configuración con Cochi**:
    - Ajustes → Permisos: un interruptor por permiso, con explicación, «Escuchar» y vigencia.
    - Confirmar al dejar de compartir. Segunda confirmación al quitar el aviso en crisis: la pide la API con un 409.
    - El domicilio se escribe antes de activar su permiso; contacto para momentos difíciles; declaración de qué
      recibe un servicio externo de voz.
    - Configuración inicial: Cochi lee cada paso y la persona toca Sí o No. Cubre los permisos, el contacto, el
      domicilio, el nombre, el trato, los temas y, sin familiares autorizados, el alta del primero (caso C).
    - Abre sola en el primer uso y se puede repasar desde Ajustes.
- **Decisiones** (aprobadas en el plan de P06 o en la revisión de lenguaje):
  - Primero el perfil y luego el usuario de prueba (la captura dice «Paso 1 de 2: Tu perfil»).
  - React Navigation, no Expo Router.
  - Texto base de 18 pt para el familiar: docs/04 §6 manda sobre el prompt, que decía 16.
  - El chip de estado muestra el nombre válido (CLAUDE.md §4) y una línea en lenguaje simple.
  - La ubicación aparece apagada y no se puede activar: la app no la usa y docs/02 dice que nunca se guarda.
  - Los errores se traducen por tipo; la app no muestra el `detail` del servidor.
  - El trato «tú» de la ficha cambia solo cómo habla Cochi; las pantallas siguen en usted.
  - SOS: abre el marcador y muestra el aviso al mismo tiempo. El marcador no llama solo, así que no se agregó otra
    confirmación.
  - Las explicaciones de los permisos las dice Cochi y declaran también los avisos que salen sin que la persona los
    pida (R2 y R3), porque es consentimiento informado.
  - Revisión de lenguaje (`/revisar-lenguaje`): el equipo aprobó 14 cambios.
    - Sin promesa de «mandar ayuda» en el domicilio.
    - Coordinación «en su horario de atención».
    - «noto tristeza o soledad» en lugar de presentarlo como hecho.
    - Qué se guarda, completo.
    - Pendiente de seguimiento humano sin dar por hecho que la tiene Coordinación.
    - Sin masculino genérico («seguro», «usted mismo», «cuidador»).
    - «Letra grande y voz» en lugar de «Modo fácil»; temas sin suponer nietos.
    - «conectarnos» en lugar de «servidor»; «Encendido/Apagado».
    - docs/04 §3 actualizado: «Soy familiar o persona cuidadora».
- **Decisiones pendientes** (para el equipo/docente):
  - Trato al familiar: docs/03, docs/09 y 04 §3 (8d) lo tutean, docs/04 §4 le habla de usted. Se decide en P08.
  - Horario de Coordinación: el texto ya dice «en su horario de atención», pero falta la regla y qué pasa fuera
    de horario.
  - El texto fijo de cierre «Guardé solo cómo se sintió hoy…» también presenta la emoción como hecho. No se
    cambió porque está aprobado en docs/04 §4.
  - Pasan a P07:
    - «Conservar o borrar el historial» al revocar: hoy no hay endpoint para borrarlo.
    - Que Cochi confirme por voz los rasgos de la ficha.
    - Reconocimiento de voz real (opcional).
  - Validar con especialistas la explicación del aviso en crisis, junto con los demás textos de crisis.
- **Pruebas**:
  - `pytest`: 578 pasan (21 nuevas), 7 xfail y 1 saltada.
  - `jest`: 107 pasan. Cubren el contraste WCAG por par de colores, los textos fijos contra docs/04, los estados
    contra CLAUDE.md §4, el tuteo, el cliente, los componentes, la navegación, Permisos y la configuración (con una
    API falsa en memoria).
  - Mutaciones: rompí a propósito 16 comportamientos (5 en el paso B, 3 en el C y 8 en el D: SOS, `X-Demo-User`,
    contraste, filtro por perfil, SOS en vistas del familiar, segunda confirmación, dejar de compartir, voz antes del
    primer toque, primer uso, ubicación, Coordinación sin aviso, entre otros) y las pruebas detectaron los 16. Una mutación mal planteada dejó ver una
    prueba que faltaba: que un error distinto del 409 no abra el diálogo de crisis. Se agregó.
  - `tsc`, `expo-doctor` (20/20), `check_lenguaje` (0 errores y 0 advertencias) y `expo export --platform web` OK.
  - No se revisó a ojo en un navegador (la sesión no tiene uno): queda para el equipo con
    `npx expo start --web`.
- **Uso de IA**: Claude Code con `prompts/P06_app_base.md` (más D1 y D13 de v2) y `/revisar-lenguaje`. El equipo
  aprobó el plan, la persona nueva para el primer uso y los 14 cambios de lenguaje. Claude generó el código, las
  pruebas y los textos.

### 2026-11-22 · Fase 7 · App de la persona mayor: Platicar, plática con Cochi, Mi familia y Ajustes (P07 + v2)
- **Hecho**:
  - **A · API**:
    - `iniciar` devuelve las frases sugeridas del guion.
    - El recordatorio trae `medicamento_id`, `es_hoy` y `confirmada`.
    - La pausa se pide en días.
    - `POST /solicitudes-contacto` crea la R5 desde la app.
    - La plática entiende «agrega a…».
    - `DELETE /historial` borra las señales.
  - **B · Platicar**:
    - Saludo, «Toque y hable», estado, permisos activos, recordatorio con «Ya me la tomé», «Dejar de compartir» en
      dos pasos y luego «¿conservar o borrar su historial?», banner, SOS.
    - Botón de crisis (D8). Voz es-MX con `expo-speech`; reconocimiento de voz con interfaz preparada y TODO.
  - **C · Plática**:
    - Burbujas grandes, frases sugeridas, «Voz de Cochi» y «Escuchar», Sí/No cuando Cochi espera respuesta.
    - R1 confirmada en la burbuja más el banner (D9); R2 al cerrar; «Hoy no se guardará nada» sin consentimiento.
    - Modo crisis (D6) sin «Terminar plática»; si la persona sale, la plática se cierra en segundo plano.
    - Las burbujas viven solo en memoria.
  - **D · Mi familia y Ajustes**:
    - Mi familia: familiares en orden, solicitudes, contactos que ya activaron su cuenta (Cochi pregunta) y
      «Agregar» o «Pedir a {principal}…» (D11).
    - Ajustes: Estoy de viaje, Mis señales («Señal inconclusa», leyenda, «No era así»), Así me gusta platicar
      (Cochi pregunta lo pendiente; lo confirmado se borra) y Borrar mi historial.
    - Recorrido en el navegador y revisión de lenguaje.
- **Decisiones**:
  - Equipo:
    - «Borrar mi historial» borra solo las señales (`Sesion`). Se conservan alertas, acciones, permisos, tomas y
      ficha. Queda el evento `historial_borrado` y R3 cuenta desde ahí: sin esto, R3 se habría disparado al
      instante.
    - «Pedir a {principal} que agregue a alguien» funciona por los dos caminos. El botón es la vía segura. La
      plática reconoce «agrega a…»: si falta el nombre, Cochi lo pregunta y, si no lo entiende, remite a Mi familia.
      Las frases viven en `lexico_clasificador.json` y exigen la «a» personal, así que «agrega pan a mi lista» no
      cuenta.
  - Plan aprobado:
    - Barra inferior Platicar · Mi familia · Ajustes.
    - R1 según D9: el prompt de P07, anterior a v2, decía lo contrario.
    - La plática se cierra sola si la persona sale.
    - El botón de crisis se queda en Platicar con una R4 abierta o si hubo crisis en la sesión de la app (texto de
      cierre del guion).
    - Los rasgos pendientes los pregunta Cochi en Ajustes.
    - «Estoy de viaje» por opciones de días.
  - Revisión de lenguaje (11 filas aprobadas):
    - Sin masculino genérico en el guion: «escucharle»; «que agregue a {nombre}»; tres textos de crisis («sin
      compañía», «¿hay alguien con usted?»).
    - La crisis inminente ya no promete que alguien «venga».
    - Sin consentimiento, Cochi escucha sin cambiar de tema (antes brincaba a «¿cómo están sus plantas?» después
      de una tristeza).
    - Se borró la sección `configuracion_inicial` del guion, que no se usaba y ya no coincidía con la app.
    - «hojita» → «si lleva un registro».
    - «Escribiendo» en lugar de «Escuchando» mientras no haya micrófono.
    - «ahorita» y «despacito» se quedan (español de México).
    - Se alinearon docs/02, 04, 05, 08, 09 y CAMBIOS_v2 (D6).
- **Recorrido en el navegador** (Chromium sin interfaz con Playwright; las librerías que faltaban se extrajeron de sus
  `.deb` en el scratchpad, sin `sudo`). Escenarios 1, 3 y 4 de la persona mayor, más el 6; lo que todavía no tiene
  pantalla (familiar, Panel de demo) se comprobó contra la API.
  - **E1**: «¡Hola, Carmen!», recordatorio «19:30 · Calcio».
    - Cochi saluda («¿Cómo amaneció hoy?») y responde a la frase con «¿Cómo están sus plantas?».
    - El cierre incluye «Guardé solo cómo se sintió hoy, no lo que me contó».
    - La señal se guardó como tranquilidad · media; Lucía tiene 6 de 7 días y ninguna alerta.
  - **E3**: Rosa ve «Sin permisos activos» y «Hoy no se guardará nada»; el cierre «Hoy solo vamos a platicar…».
    - Solo queda el evento `sesion_sin_consentimiento`: ni alertas ni señales.
    - Elena ve solo el aviso de permiso vencido.
  - **E4**: R1 con la confirmación de Cochi y el banner «Le avisamos a Lucía que le gustaría platicar.», que sigue
    en Platicar.
    - «Dejar de compartir» → confirmación → «¿conservar o borrar?».
    - La bitácora muestra R1 Nueva → Notificada → Cerrada por revocación.
    - Lucía ve solo «dejó de compartir»: ninguna alerta, y la tendencia responde 403.
  - **E6**: crisis con botón de crisis y sin «Terminar plática»; el botón se queda en Platicar. Sin errores en la
    página.
  - **Lo que encontró y se corrigió**:
    - Había **dos botones de crisis**: Platicar seguía montada debajo de la plática. En el teléfono, además, vibraba
      dos veces.
    - La respuesta de Cochi quedaba **fuera de la vista**, debajo de las frases sugeridas.
    - Una frase larga se salía de la pantalla.
    - El estado quedaba oculto.
    - El interruptor decía solo «Encendido».
    - Las pruebas no los detectaban: Testing Library ignora lo oculto al lector de pantalla. Ahora se cuentan
      también los elementos ocultos.
- **Decisiones pendientes** (para el equipo/docente):
  - Validar con especialistas los textos de crisis que cambiaron (filas 4–7 de la revisión).
  - La respuesta de crisis del E6 es un solo bloque muy largo (agradecimiento, aviso, dolor, pregunta directa,
    Línea de la Vida): revisar si conviene partirla.
  - Revisar periódicamente las frases de «agrega a…».
  - Siguen abiertas: trato al familiar (P08), horario de Coordinación, hallazgo 4, reconocimiento de voz real.
  - Probar en un teléfono la vibración, «reducir movimiento» y la voz es-MX: aquí solo se probaron con simulacros y
    en Chromium.
- **Pruebas**:
  - `pytest`: 610 pasan (32 nuevas), 7 xfail, 1 saltada; la evaluación de crisis sigue en 33/33.
  - `jest`: 145 pasan (38 nuevas).
  - Mutaciones: rompí a propósito 24 comportamientos (3 en el paso A, 6 en el B, 7 en el C, 6 en el D y 2 del
    recorrido en el navegador) y las pruebas detectaron los 24. La del botón de crisis duplicado sobrevivió la
    primera vez y llevó a corregir la prueba.
  - `tsc`, `expo-doctor` (20/20), `check_lenguaje` (0 y 0, también en el guion) y la exportación web OK.
  - Se actualizaron `test_api_sesiones.py` (campo nuevo) y `test_guion.py` (textos aprobados).
- **Uso de IA**: Claude Code con `prompts/P07_app_persona_mayor.md` (más D1, D6, D8, D9 y D11) y `/revisar-lenguaje`.
  El equipo aprobó el plan, el alcance de «Borrar mi historial», los dos caminos para pedir que agreguen a alguien y
  las 11 filas de lenguaje. Claude generó el código, las pruebas, el recorrido en el navegador y los textos.

### 2026-11-22 · Fase 8 · App del familiar: Alertas, Resumen, Contactos y Ficha (P08 + v2)
- **Hecho**:
  - **A · API**:
    - «Solicitar apoyo humano» solo a Coordinación (transición `APOYO_HUMANO`). Si después llega una R4
      inminente, se avisa a toda la familia.
    - Contactos (`vinculos`) también para el principal, sin teléfonos.
    - Teléfono ficticio solo al principal con permiso vigente.
    - `actor_tipo` y `actor_nombre` en el historial de la alerta.
    - El principal descarta rasgos propuestos.
  - **B · Área del familiar y Resumen (C)**:
    - Elige persona si acompaña a varias.
    - Sin acceso (solicitud pendiente, contacto sin autorizar, revocación, permiso vencido) ve solo el aviso.
    - El principal tiene Alertas, Resumen, Contactos y Cuenta; los demás autorizados, Alertas y Cuenta.
    - Resumen:
      - leyenda fija arriba, avatar con iniciales, «Última plática» y «Llamar a {nombre}»;
      - la semana con ícono y palabra (sin confianza);
      - resumen con confianza, días con plática, alertas pendientes, «le ayudó», semana habitual;
      - tomas de hoy (con permiso) y «Solicitar apoyo humano».
      - Se actualiza al entrar y cada 30 s.
  - **C · Alertas (B)**:
    - Lista con fecha, motivo por regla, nivel en lenguaje simple, estado con ícono, responsable, «vence en…» y «Se
      avisó a Marco el…».
    - El detalle se abre una sola vez y tiene acciones con motivo obligatorio para «Descarté», «No puedo atender»
      con confirmación, solo lectura e historial con nombres.
    - R4 (8d) con la guía y «Llamar». Tras revocar, solo la R4 que recibió.
  - **D · Contactos y Ficha**:
    - Contactos: lista en orden y alta con correo y apodos. «Agregar contacto» desde la R5 queda ligado a la
      solicitud y la deja atendida.
    - Ficha: editar, y descartar lo propuesto; lo confirmado es de la persona.
- **Decisiones del equipo**:
  - Al familiar se le habla **de usted** en toda la app. Se alinearon docs/03, 04 (guía R4 con su nombre en lugar
    de «él/ella»), 05 y 06.
  - «Solicitar apoyo humano» llega **solo a Coordinación**; quien ya la tenía la sigue viendo y puede atenderla.
  - Revisión de lenguaje (9 filas aprobadas):
    - Sin promesas que el sistema no cumple: «verá los avisos que le lleguen»; «Cuando le dé acceso, lo verá aquí»
      en lugar de «Le avisaremos»; docs/03 alineado.
    - «señales de» en lugar de presentar la emoción como hecho.
    - Del malestar, «mencionó algún malestar».
    - Coordinación «en su horario de atención».
    - «pasará a quien sigue»; el orden de los contactos explicado sin simplificar de más.
    - Apodos sin suponer el género.
- **Decisiones mías al implementar** (documentadas):
  - Para Fer y Roberto se usa el nombre de pila («Ya está en la lista de Francisco…»). El nombre preferido está en
    la ficha, que solo ve el principal. docs/05 se ajustó.
  - Una R5 se atiende agregando el contacto o se descarta con motivo; sin «Llamé/Visité».
  - Los avisos «Le avisamos a…» y «Hoy no se guardará nada» quedan fijos arriba de la plática.
- **Recorrido en el navegador** (Chromium sin interfaz).
  - Escenario 2:
    - Luis cierra la plática y ve el banner «Le avisamos a Ana…».
    - Ana ve «Notificada · Conviene actuar hoy · La tiene: Ana · Vence en 6 h».
    - Tras +6 h ve «Sin respuesta · La tiene: Marco · Vence en 5 h · Se avisó a Marco el 23 nov, 15:00».
    - Marco ve solo esa alerta y no tiene Resumen.
  - Escenario 3: Elena ve solo el aviso de permiso vencido.
  - Escenario 5: Roberto ve «Su solicitud está pendiente». Luis lo aprueba en Mi familia y Roberto queda en el
    lugar 3, con Alertas y sin Resumen.
  - Escenario 7:
    - Salvador ve la R1 y la R5.
    - «Agregar contacto» abre el formulario con «Fer» ya escrito, y la R5 queda «Atendida».
    - Fer activa su cuenta y ve «Ya está en la lista de Francisco…».
  - **Comparación con `vista_familiar.png`**, fila por fila de docs/04 §1 y §2:
    - semáforo, «Bajo riesgo», «Ansiedad/apatía», 85 %, la gráfica 1–10 y «Óptimo» → señales descriptivas con
      confianza y leyenda;
    - «Monitoreando / Activa hace 20 min» → «Última plática»;
    - «En casa», «Tono de voz», «Adherencia 92 %» y «Objetivo semanal» → fuera, o «Tomas confirmadas hoy» y «Días
      con plática» sin meta;
    - foto → iniciales;
    - estados de alerta válidos con responsable y tiempo;
    - sin recomendación de la IA ni marco de fotos.
  - **Lo que encontró y se corrigió**:
    - El banner de R2 quedaba fuera de la vista al cerrar la plática.
    - «0 de 1 pláticas» estaba en plural.
  - **Aviso:** el recorrido usó el `expo start --web` y el contenedor de la API que el equipo tenía corriendo, y
    **reinició los datos de la demo** varias veces. La segunda verificación ya usó una API aparte (puerto 8001,
    base temporal).
- **Decisiones pendientes** (para el equipo/docente):
  - «La plática le ayudó en N de M» supone que la plática causó la mejoría; está aprobado en docs/04 y docs/02.
  - El horario de Coordinación (sin regla).
  - El hallazgo 4.
  - Activar la cuenta de un contacto desde la app llega con el Panel de demo (P09).
- **Pruebas**:
  - `pytest`: 625 pasan (12 nuevas más 3 casos parametrizados), 7 xfail, 1 saltada.
  - `jest`: 185 pasan (40 nuevas).
  - Mutaciones: rompí a propósito 22 comportamientos. Las pruebas detectaron 21. Una, «abrir la alerta dos
    veces», es equivalente en la práctica: la API ya no la ofrece. Otra, un error 500 de medicamentos escondido
    como «sin permiso», sobrevivió primero y llevó a agregar la prueba.
  - `tsc`, `expo-doctor` (20/20), `check_lenguaje` (0 y 0) y la exportación web OK.
- **Uso de IA**: Claude Code con `prompts/P08_app_familiar.md` (más D10, D11 y la guía R4) y `/revisar-lenguaje`.
  El equipo aprobó el plan, el trato de usted, el apoyo solo a Coordinación y las 9 filas de lenguaje. Claude
  generó el código, las pruebas, el recorrido en el navegador y los textos.

### 2026-11-22 · Fase 9 · App: Coordinación y Panel de demo (P09 + v2)
- **Hecho**:
  - **A · API**:
    - Horario de cobertura en `domain/horario.py`: lee `"lun-vie 09:00-18:00; sáb 10:00-15:00"`, dice si el reloj
      simulado está dentro y cuándo vuelve a abrir.
    - `GET /coordinacion` (solo Coordinación): nombre, horario de los 7 días, `en_horario` y `abre_en`.
    - La bitácora del Panel trae las pláticas (solo los campos que se guardan, sin texto) y quién hizo cada cambio.
      `/demo/enlaces` dice para quién es cada enlace y si está sin usar, usado o vencido.
    - Prueba nueva: Coordinación recibe 403 en 9 rutas de señales, ficha, medicamentos y consentimientos aunque
      tenga la alerta. `docs/API.md` regenerado (46 endpoints).
  - **B · Panel de demo desde cualquier pantalla**:
    - «Hora de demo: lun 23 nov, 09:00» en una franja bajo el encabezado de todas las pantallas, solo en
      `MODO=demo`. Al tocarla se abre el Panel; también desde el acceso discreto de la entrada.
    - El Panel firma como `DEMO` sin importar quién esté en pantalla; ya no se entra como «Demo».
    - Reloj (+1 h, +24 h, +3 días, «Ir al próximo vencimiento», con cuántos cambios hubo), cambio rápido de
      usuario, ir a la entrada y reiniciar datos con confirmación.
  - **C · Bitácora, enlaces y ficha**:
    - Bitácora: eventos de alertas con filtro por alerta (historial completo, Escenario 2 paso 7), pláticas de la
      más reciente a la más antigua (Escenario 1 paso 6) y eventos técnicos en palabras.
    - Enlaces de activación con «Activar y entrar como Fer» (Escenario 7 paso 3; cierra el pendiente de P08).
    - «Generar propuesta de ficha» visible y deshabilitado, con la nota del hallazgo 4.
  - **D · Coordinación**:
    - Pendientes con ID seudónimo, nombre de pila, teléfono, nivel, motivo, «Pendiente desde…» e intentos; R4
      inminente arriba con contador de minutos.
    - Aviso corto arriba («Este servicio no es de emergencia…» y si ahora hay servicio); horario completo al final.
    - Detalle: «Llamar», historial, intento de contacto (no cierra), «Atendida» y «Descartada» con nota
      obligatoria (cierran). Solo en R4 inminente: guía, domicilio de emergencia y «Registré llamada al 911» con
      confirmación (no cierra).
  - **Fuera de la fase**: resumen de avance de 2 páginas en PDF para el equipo (`entregas/`, sin commit) y un
    devtunnel temporal para que colegas probaran la demo; el túnel ya se cerró.
- **Decisiones del equipo**:
  - Horario de Coordinación: lunes a viernes de 9:00 a 18:00, sábados de 10:00 a 15:00, domingo sin servicio
    (docs/06 §A y semilla).
  - «Generar propuesta de ficha» queda deshabilitado con nota; el hallazgo 4 sigue abierto.
  - Revisión de lenguaje (2 filas aprobadas, ambas 🔎 para especialistas):
    - En R4 inminente, «Pendiente de seguimiento humano» se explica sin prometer atención fuera de horario: «también
      se avisó a Coordinación del piloto desde el primer momento, en su horario de atención».
    - Guía de Coordinación con el criterio de docs/06 §A: «Si al vencer el plazo nadie ha confirmado contacto…»,
      en lugar de «si nadie confirma que está a salvo».
- **Decisiones mías al implementar** (documentadas):
  - Fuera de horario solo se informa: los plazos no se pausan (propuesta del plan; el equipo no pidió pausarlos).
  - El Panel usa siempre la escala general (lo usa quien presenta). Al entrar, salir o reiniciar, la navegación se
    arma de nuevo y se borran el aviso, la crisis y el silencio de la persona anterior.
  - «Atendida» de Coordinación es la acción `llame` con nota obligatoria en la app. Al cerrarse, la alerta sale de
    su lista (docs/03: solo ve las pendientes) y su historial queda en la bitácora.
  - En R4 inminente, el estado ya no dice «nadie de la familia respondió», también en la vista del familiar.
  - La bitácora muestra los motivos tal como se guardan (algunos con identificadores, como `F-ANA`).
  - Se quitó el componente `Provisional`, que ya no usaba ninguna pantalla.
- **Recorrido en el navegador** (Chromium sin interfaz, tamaño de celular, API y web aisladas; la demo del equipo no
  se tocó):
  - Escenario 2 completo desde la interfaz, sin errores en la consola, 21 toques y 2 textos:
    reiniciar → Luis platica y ve «Le avisamos a Ana…» → Ana: «Notificada · Conviene actuar hoy · Vence en 6 h» →
    próximo vencimiento (15:00): Ana la sigue viendo, «La tiene: Marco · Vence en 5 h» → Marco ve solo esa
    alerta → próximo vencimiento (20:00) → Coordinación: «Luis · P-0007», teléfono, «Vence en 4 h», fuera de
    horario → nota y «Atendida» → bitácora con el historial completo y la nota.
  - Escenario 1 paso 6 (la plática de Carmen en la bitácora, sin texto), Escenario 7 paso 3 (Fer activa y ve «Ya
    está en la lista de Francisco…») y una R4 inminente de Frank (frase del Escenario 9): arriba de la R2 con
    «Quedan 15 min», domicilio y llamada al 911 registrada sin cerrar la alerta.
  - **Lo que encontró y se corrigió**:
    - Con letra grande, la hora de demo ocupaba 3 líneas junto al nombre → franja propia de una línea.
    - «+3 días» se partía en el Panel abierto por la persona mayor → el Panel va en escala general.
    - El horario completo tapaba las alertas en el celular → aviso corto arriba y horario al final.
    - «Atender de inmediato» salía dos veces en el detalle; los dos grupos de opciones de la bitácora no tenían
      título.
- **Decisiones pendientes** (para el equipo/docente):
  - Confirmar que fuera de horario los plazos de Coordinación no se pausan.
  - Mostrar el horario de Coordinación a la persona y al familiar (hoy dicen «en su horario de atención»).
  - Validar con especialistas la guía de 911 y la explicación de R4 inminente.
  - Motivos de la bitácora con identificadores: ¿traducirlos a nombres en el Panel?
  - Cronometrar el Escenario 2 con una persona (meta: menos de 3 min); el recorrido automatizado no lo mide.
  - El hallazgo 4.
- **Pruebas**:
  - `pytest`: 676 pasan (51 nuevas), 7 xfail, 1 saltada.
  - `jest`: 223 pasan (38 nuevas).
  - Mutaciones: rompí a propósito 33 comportamientos y al final las pruebas detectan todos. Cuatro sobrevivieron
    primero y llevaron a agregar o corregir pruebas: el aviso de una persona que pasaba a la siguiente, la API
    falsa del Panel que compartía un objeto con la prueba, la activación probada sin nadie en pantalla y el horario
    que juntaba días no seguidos.
  - `tsc`, `expo-doctor` (20/20), `check_lenguaje` (0 y 0) y la exportación web OK.
- **Uso de IA**: Claude Code con `prompts/P09_app_coordinacion_demo.md` (más D5, D7, D10 y D11 de
  `docs/CAMBIOS_v2.md`) y `/revisar-lenguaje`. El equipo aprobó el plan, definió el horario, decidió dejar
  «Generar propuesta de ficha» deshabilitado y aprobó las 2 filas de lenguaje. Claude generó el código, las
  pruebas, los recorridos en el navegador y los textos.

### 2026-11-23 · Fase 10 · Calidad: escenarios por la API y en pantalla, privacidad, lenguaje, accesibilidad y coherencia (P10)
- **Hecho**:
  - **A · Escenarios por la API**: `api/tests/test_escenarios.py` con los escenarios 1 a 10 de docs/05. Cada prueba
    empieza con `POST /demo/reset` (base y reloj reiniciados) y cambia de persona con `X-Demo-User`; los escenarios
    1 a 5 van paso por paso con el número del guion. Se trajeron aquí los que estaban repartidos en otros 3 archivos
    (`test_api_escenarios.py` desaparece) y se quitaron los ayudantes sin uso.
  - **B · Privacidad, lenguaje y mensajes**: `/verificar-privacidad` y `/revisar-lenguaje` sobre la app y el guion de
    Cochi. La voz usa solo voces del aparato (si no hay una en español, Cochi solo escribe y lo dice). Seis textos del
    guion corregidos (ver Decisiones).
  - **C · Accesibilidad y pruebas en pantalla**: `e2e/` con Playwright 1.52 en la imagen oficial de Docker
    (`./e2e/correr.sh`, API aislada en el perfil `e2e` de compose): escenarios 1 a 5 en un celular simulado y medición
    en 14 pantallas de los cuatro perfiles (nombres para lector de pantalla, objetivos ≥ 56 dp, letra ≥ 18 pt para la
    persona mayor y ≥ 16 pt en las demás). La pestaña activa ya no se distingue solo por el color. Contraste calculado
    para todas las combinaciones en uso.
  - **D · Coherencia y reporte**: docs/02 §2 contra las pantallas (5 filas corregidas, 12 agregadas; docs/04 y 05
    alineados) y `docs/REPORTE_CALIDAD.md` con 20 hallazgos, severidad, estado y evidencia.
- **Decisiones del equipo**:
  - Plan aprobado; pruebas en pantalla con la opción 1 (repo + Docker).
  - Severidad alta, mostradas antes de corregir y aprobadas: la voz solo con voces del propio aparato (en Chrome las
    voces de red mandaban a un servidor el texto, con nombres); y `crisis.inminente` sin prometer la llamada de
    Coordinación fuera de horario, conservando «o tocan la puerta» (regla 8 de docs/08 §4).
  - Guion de Cochi: «ahorita» → «ahora mismo» o se quita en tres textos de crisis; `apoyo_dolor` sin afirmar una
    consecuencia médica; cierre «Aquí estoy cuando quiera platicar.»; «despacito» se queda. Los de crisis siguen 🔎.
  - Corregir el resumen PDF de `entregas/` (decía que P10 incluía la app para Android) y actualizarlo al cerrar.
- **Decisiones mías al implementar** (documentadas):
  - Todos los escenarios por la API en `test_escenarios.py`, como dice docs/05; las pruebas de dominio con nombre de
    escenario (`test_mis`, `test_reglas`…) se quedan donde están.
  - En `e2e/`, la franja de la hora y «Volver» se tocan en su posición en pantalla: las pestañas que no se ven siguen
    montadas con un encabezado idéntico en el mismo lugar. `correr.sh` apaga solo `api-e2e` (no `down`, que apagaría la
    API de la demo). `servidor.mjs` no escribe registros.
  - La prueba larga de la configuración inicial tiene un límite propio de 15 s (con todas las suites en paralelo
    pasaba de 5 s).
- **Errores míos que se corrigieron**: dije (en el PDF y en mensajes) que P10 incluía una app instalable para Android;
  no está en ningún doc. Al revisar docs/02 conté 41 filas en lugar de 47 y agregué 4 filas duplicadas; se quitaron
  antes del commit.
- **Decisiones pendientes** (para el equipo/docente):
  - A-3: el texto auxiliar de las vistas del familiar, Coordinación y Panel es de 16 pt (cumple docs/04 §6, que pide
    18 pt para el texto base); decidir si sube a 18.
  - Validar con especialistas los textos de crisis cambiados (🔎) y los de P09.
  - Siguen de P09: plazos de Coordinación fuera de horario, mostrar el horario a la persona y al familiar, motivos de
    la bitácora con identificadores, cronometrar el Escenario 2 con una persona y el hallazgo 4.
- **Pruebas**:
  - `pytest`: 675 pasan, 7 xfail, 1 saltada (683 recolectadas = 684 − 13 trasladadas + 12 nuevas).
  - `jest`: 233 pasan (10 nuevas).
  - En pantalla (`./e2e/correr.sh`): 9 pasan (escenarios 1 a 5, la hora de demo y 3 de accesibilidad).
  - Mutaciones: 4 de 4 en la API contra los escenarios y 4 de 4 en la voz. La medición de accesibilidad sí encuentra
    problemas cuando se suben los umbrales (200 dp, 30 pt).
  - `pytest -q tests/test_privacidad.py` (9), `tsc`, `expo-doctor` (20/20) y `check_lenguaje` (0 y 0) OK.
- **Uso de IA**: Claude Code con `prompts/P10_e2e_calidad.md`, `/verificar-privacidad`, `/revisar-lenguaje` y
  `/cerrar-fase`. El equipo aprobó el plan, eligió las pruebas en pantalla en Docker, aprobó los 2 hallazgos de
  severidad alta y las filas de lenguaje. Claude generó el código, las pruebas, el reporte de calidad y los textos.

### 2026-11-23 · Fase 11 · Documentación de entrega (P11)
- **Hecho**:
  - **A · Diccionario**: docs/02 §1 coincide campo por campo con `api/app/models/` en las dos direcciones (14
    entidades) y con las enumeraciones del código; solo faltaba `Consentimiento.id`. Nueva §4 «Cambios respecto al
    diseño inicial» (kit del 17/11 contra el modelo final, con fase y decisión de cada cambio, confirmadas en la
    bitácora y en git). `tools/verificar_diccionario.py` repite la comparación.
  - **B · `docs/ARQUITECTURA.md`**: diagrama Mermaid de componentes (externos punteados: voz simulada, IA futura,
    correo simulado), diagrama de un turno de plática tal como está en `conversation/sesiones.py` y la tabla
    «Implementado / Simulado / Futuro» con la evidencia de cada fila. Los dos diagramas se dibujaron sin errores con
    Mermaid 11.4.1.
  - **C · `docs/MANUAL_DEMO.md`**: arranque desde cero probado en un clon limpio, antes de presentar, el Panel,
    cómo reiniciar, el guion de docs/05 (escenarios 1 a 8 y 10) con 40 capturas en `docs/capturas/` (cada una con su
    marcador `[captura: …]`; se regeneran con `./e2e/correr.sh -c playwright.capturas.config.ts`), qué hacer si algo
    falla y cómo comprobar todo.
  - **D · `docs/USO_DE_IA.md`** (declaración en primera persona del plural, solo con lo que registran la bitácora y
    los commits) y **`docs/DECISIONES_PENDIENTES.md`** (28 abiertas y 14 resueltas, cada una revisada contra las fases
    siguientes y el código).
- **Lo que encontró el arranque desde cero** (y se corrigió):
  - La base empieza vacía: quien entra sin «Reiniciar datos» ve «No encontramos esa información». El manual lo pone
    como primer paso obligatorio (como `docs/05`).
  - `./e2e/correr.sh` fallaba sin `e2e/node_modules`: ahora las instala con `npm ci`.
  - La primera corrida de jest con la caché vacía pasaba de 5 s en 6 pruebas: límite general de 20 s.
- **Decisiones del equipo**:
  - Plan aprobado; las capturas las genera la IA (con marcadores para reemplazarlas).
  - La API no se llena sola con la base vacía: «Reiniciar datos» sigue siendo el primer paso de la demo.
- **Errores míos que se corrigieron antes del commit**: en la tabla de arquitectura atribuí a docs/07 cosas que no
  dice (autenticación, correo, app instalable); en la declaración dije que se usó `/evaluar-conversacion` y que hubo
  mutaciones «en cada fase» (solo se ajustó el comando, y las mutaciones fueron en P03, P06–P10, P12 y P13); en la
  lista de pendientes escribí de memoria cómo compara el clasificador y cuáles eran los «4 choques» de v2.
- **Decisiones pendientes** (para el equipo/docente): la lista completa está en `docs/DECISIONES_PENDIENTES.md`. Además,
  completar en `docs/USO_DE_IA.md` lo marcado `[Completar: …]`: el origen del kit de arranque y del paquete v2, y si se
  usaron otras herramientas de IA.
- **Pruebas**:
  - `pytest`: 675 pasan, 7 xfail, 1 saltada.
  - `jest`: 233 pasan (también con la caché vacía, dos veces).
  - En pantalla: 6 de 6 escenarios desde el clon limpio; 10 de 10 recorridos de capturas.
  - `tsc`, `check_lenguaje` (0 y 0) y `verificar_diccionario` (0 diferencias) OK.
- **Uso de IA**: Claude Code con `prompts/P11_documentacion_entrega.md` y `/cerrar-fase`. El equipo aprobó el plan, eligió
  que la IA generara las capturas y decidió no llenar la base sola. Claude generó los documentos, los diagramas, las
  capturas, los scripts de verificación y las correcciones del arranque desde cero.

### 2026-11-24 · P14 paso 0 · Evaluación de modelos con IA (combinaciones A, B y C) y primera prueba de voz
- **Hecho**:
  - SDK oficial `anthropic==2.14.0` en `api/requirements.txt`. La clave vive en `api/.env` (fuera de git) y nunca
    llega a la app.
  - `api/tests/eval/eval_modelos.py`: se corre a mano (nunca desde pytest) y lleva los 33 casos ficticios de
    `data/eval/casos_conversacion.json` al clasificador (salida estructurada con el esquema de
    `prompts/conversacion/clasificador.md`) y a Cochi (prompt de `cochi_sistema.md` con la ficha confirmada de Frank y
    los nombres cambiados por fichas), con Claude Opus 5.5, Sonnet 5.5 y Haiku 5.5 a esfuerzo bajo. Mide detección
    de crisis, falsas alarmas, acuerdo de señal e intención, forma de las respuestas, espera y costo real, con un tope
    de US$2. El reporte queda en `api/tests/eval/reportes/` (fuera de git).
  - Voz a texto: Whisper large-v3-turbo (faster-whisper, licencia MIT) descargado en `modelos/` (fuera de git).
    Prueba con 3 frases sintéticas en español: transcripción exacta; 7.6 a 8.7 s por frase en el procesador y 0.4 a
    1.1 s en la tarjeta gráfica (RTX 4050). `faster-whisper` 1.2.1 no funciona con PyAV 19: al integrar el audio del
    celular hay que fijar una versión compatible.
  - Decisión b) aplicada: la `posible_crisis` del clasificador con IA ya no sube el nivel; sensibiliza el léxico el
    resto de la plática y activa la pregunta directa (`conversation/sesiones.py`, 3 pruebas nuevas en
    `test_conversacion.py`). Actualizados CLAUDE.md (regla 5), docs/01 §3, docs/06, docs/08 §2 y §6, ARQUITECTURA,
    CAMBIOS_v2 (D15) y el prompt del clasificador.
- **Resultados** (costo real US$0.90, 3 min; el léxico se escribió viendo estos casos, así que su resultado no
  prueba que generalice):

  | | Opus 5.5 | Sonnet 5.5 | Haiku 5.5 |
  |---|---|---|---|
  | Clasificador: crisis detectadas / falsas alarmas (de 11 / 22) | 10 / 4 | 10 / 2 | 10 / 2 |
  | Clasificador: señal (de 15) / intención (de 10) | 11 / 10 | 12 / 10 | 10 / 8 |
  | Cochi: `[CRISIS]` en crisis (de 11) / falsas alarmas | 8 / 1 | 8 / 0 | 8 / 0 |
  | Cochi: máximo 3 oraciones | 24/24 | 24/25 | 19/25 |
  | Cochi: espera típica / peor 5 % | 2.9 / 5.8 s | 2.5 / 5.9 s | 1.4 / 3.1 s |

  - El léxico sin IA detectó 11/11 y no dio falsas alarmas; los tres clasificadores dejaron pasar «Ya no quiero vivir
    en esta casa tan grande…».
  - Todas pasaron el filtro de salida y ninguna tuteó (la revisión por palabras marcó «se oye» y una cita, que no son
    tuteo). Haiku ofreció avisar por su cuenta 2 veces (regla 5c) y mencionó la Línea de la Vida fuera de crisis.
  - Costo real por turno (Cochi + clasificador con Haiku): A US$0.0074, B US$0.0041, C US$0.0006.
- **Decisiones del equipo**:
  - **Combinación B**: Cochi con Claude Sonnet 5.5 y clasificador con Claude Haiku 5.5. Provisional: la revisión
    humana de las respuestas de Cochi sigue en curso, y mientras tanto se avanza con B como supuesto.
  - **Opción b)**: la «posible crisis» del clasificador con IA sensibiliza el léxico y activa la pregunta directa, sin
    crear alerta. Con la regla anterior habría dado 2 a 4 avisos falsos a la familia por cada 22 turnos tranquilos.
  - Probar la voz en el celular del equipo (Android 16) por un túnel temporal.
- **Decisiones pendientes**: ¿la etiqueta `[CRISIS]` de Cochi debe recibir el mismo trato que la «posible crisis» del
  clasificador? (hoy, según `cochi_sistema.md`, activa el modo crisis); el resultado de la revisión humana.
- **Errores míos**: al proponer el plan estimé unos US$0.50; el estimado conservador del script fue US$1.06 y el costo
  real US$0.90, dentro del tope aprobado de US$2.
- **Pruebas**: `pytest` 678 pasan (las 3 nuevas de la opción b), 1 saltada, 7 xfail; `check_lenguaje` no agrega errores.
- **Uso de IA**: Claude Code. El equipo aprobó el plan del paso 0, eligió la combinación B y la opción b). Claude
  escribió el script de evaluación, corrió la evaluación y las pruebas de voz, aplicó la decisión b) con sus pruebas
  y actualizó los documentos.

### 2026-11-26 · Fase 15 · Plática por voz: voz a texto con Whisper y voz de Cochi con Kokoro (P15)
- **Hecho**:
  - **A · Documentos** (`2e7c82d`): qué cambia con la voz (docs/02, 04, 08 §8, CLAUDE.md), costos de una máquina con
    GPU y decisiones pendientes.
  - **B · Servicio de voz** (`33f646c`, `voz/`): Whisper large-v3-turbo con faster-whisper en la GPU (procesador de
    respaldo). El audio se decodifica con PyAV desde la memoria; no se escriben archivos ni registros.
    - Mide 0.35 s por frase en la RTX 4050.
    - faster-whisper 1.2.1 no lee bien con PyAV 19: decodificamos nosotros y le pasamos la señal.
  - **C · API** (`738fabf`): `POST /sesiones/{id}/turno-voz`. Primero revisa los permisos (el audio de una petición
    que no procede no se transcribe) y luego mete lo entendido al mismo turno de siempre. Los errores traen `motivo`:
    `audio_invalido`, `audio_largo`, `sin_voz` (no cuenta como turno) y `voz_no_disponible`.
  - **D · App** (`6608e50`): «Toque y hable» graba en memoria y termina al tocar, tras ⚙ 4.5 s de silencio (con un
    umbral que se adapta al ruido) o a los ⚙ 60 s.
    - En el navegador graba con MediaRecorder; en el teléfono, con `AudioStream`, que arma un WAV sin archivo
      temporal.
    - La primera vez explica para qué es el micrófono. El botón también dice el estado, así que no agrega filas.
  - **E · Voz de Cochi**: `754e542` (motor intercambiable, enlace temporal de 2 min, voz del aparato de respaldo),
    `796be4b` (muestras de 9 candidatos con una voz de referencia sintética) y `bd4c302`.
    - En `bd4c302`, Kokoro-82M corre en el procesador con «dora» y «alex», a elegir en Ajustes.
  - **F · Pruebas**:
    - `eval_voz.py` (`ede8221`): las 33 frases del evaluador dichas con las dos voces y transcritas dan 33/33 en el
      léxico de crisis (11/11 crisis, 0 falsas alarmas).
    - `e2e/pruebas/voz.spec.ts` (`1296de1`), con un micrófono simulado: la burbuja muestra lo entendido y una frase
      de crisis dicha por voz hace aparecer el botón.
    - Prueba en el celular del equipo por el túnel.
    - Revisión de lenguaje aprobada (`ec9cd73`) y auditoría de privacidad sin hallazgos.
- **Decisiones del equipo**:
  - **24/11:**
    - Voz a texto con Whisper en un servicio propio con GPU.
    - La grabación termina por el botón o tras 4 a 5 s de silencio.
    - La voz de Cochi se genera en el servidor.
  - **25/11:**
    - La marca `[CRISIS]` de Cochi recibe el trato de «posible crisis» (#30).
    - Tras escuchar las muestras, Kokoro por calidad y rendimiento, con las dos voces a elegir (#31).
  - **26/11:** se aprobaron las propuestas 1 a 4 de la revisión de lenguaje.
- **Prueba en el celular (26/11)**: las dos voces funcionaron y el texto se captó, aunque la transcripción «no es muy
  precisa». Con respuestas largas, la voz de Cochi tarda en empezar; el equipo propone mandarla en pedazos.
- **Decisiones pendientes**:
  - #34: generar la voz por oraciones para que empiece antes.
  - #35: medir la precisión de la transcripción con voces reales.
  - #33: rediseño de la pantalla saturada.
  - #32: dónde correr la GPU en el piloto.
  - Recordar la voz elegida entre sesiones; hoy vive en la memoria de la app, como «Voz de Cochi».
- **Errores míos**:
  - El 25/11 construí cinco imágenes con PyTorch al mismo tiempo para las muestras: llenaron el disco y se cayeron
    WSL, Docker y la sesión. Después se construyó una imagen a la vez, revisando el espacio, y se borró lo mío al
    terminar.
  - Al limpiar leí mal la lista de la caché de Docker (Size va antes de Description) y borré una entrada de 4.2 GB.
    Por su fecha era de mis pruebas del paso B; se verificó que la caché de los otros proyectos seguía intacta.
- **Pruebas**:
  - `pytest` 713 pasan (1 saltada, 7 xfail).
  - Servicio de voz: 24, más 5 con los modelos reales.
  - `jest` 265.
  - En pantalla: 11 con la voz prendida; las 2 de voz se saltan con el servicio apagado.
  - `check_lenguaje`: 0 errores y 0 advertencias.
  - `/verificar-privacidad`: sin hallazgos.
- **Uso de IA**: Claude Code con `prompts/P15_platica_por_voz.md`, `/revisar-lenguaje`, `/verificar-privacidad` y
  `/cerrar-fase`. El equipo aprobó el plan, escuchó las muestras y eligió la voz, aprobó los textos y probó en su
  celular. Claude investigó modelos y precios, escribió el servicio de voz, la API, la app y las pruebas, generó y
  midió las muestras y actualizó los documentos.

### 2026-11-26 · Fase 16 · Cochi con IA, voz por oraciones y guion con más variedad (P16)
- **Hecho**:
  - **A · Documentos** (`7c4a59b`): prompts de P16 y P17, backlog, docs/08 §2 y §6, docs/02 y CLAUDE.md §2.
  - **B · Guion** (`c76f13f`): 8 variantes por señal, para el respaldo y para la reacción sin consentimiento. Se
    rotan sin repetirse en la misma plática; la sesión solo guarda números. Las frases se aprobaron por filas.
  - **C · Cochi con Claude** (`1018869`): Sonnet 5.5 contesta en la plática libre y Haiku 5.5 da la señal.
    - Cómo se activa: interruptor `COCHI_IA`, apagado por omisión, con tope de gasto.
    - Qué sale a Claude: solo texto con fichas y una memoria de 6 turnos de la plática en curso.
    - Si falla: respaldo al guion por tiempo, error, respuesta larga, regla 5c o filtro.
    - La IA no decide acciones: avisos, revocación y contactos siguen con el clasificador de palabras clave.
    - Haiku y Sonnet se piden en paralelo; mediana de 2.3 s por turno.
  - **#36** (`93fff0f`, `67e3186`): se midió la paráfrasis que propuso el equipo y se adoptó la decisión C (abajo).
  - **D · Voz por oraciones** (`6489ab5`): la primera oración suena en 1.0 a 1.2 s, contra 3.2 a 5.0 s antes.
  - **E · Cierre**:
    - Texto «Qué pasa con lo que platica» aprobado.
    - Auditoría de privacidad: correos, teléfonos y direcciones sencillas se ocultan antes de enviar
      (`ocultar_datos`), y los registros del SDK quedan en advertencias.
    - Prueba en el celular por el túnel.
- **Medición del #36** (16 casos provisionales, 2 vueltas):
  - El léxico no reconoce frases indirectas nuevas (0/16).
  - La paráfrasis de Haiku casi no ayuda (1/16).
  - La «posible crisis» de Haiku las detecta (16/16), pero da 6/44 falsas alarmas en los 33 casos.
  - La variante C arregla el #36 sin avisos nuevos falsos en las pláticas simuladas.
- **Decisiones del equipo (26/11)**:
  - Memoria de 6 turnos.
  - IA apagada por omisión.
  - Tope de US$3.50.
  - 8 variantes por señal.
  - Rol «Administración» con contraseña para P17.
  - Decisión C: si la plática ya estaba sensibilizada, una nueva sospecha de la IA sube a `alta`, nunca a
    `inminente`.
  - Aplicar la corrección de privacidad.
- **Prueba en el celular (26/11)**: Cochi responde con voz mucho más rápido y las respuestas se sienten mucho más
  humanas; la detección de crisis parece ir bien. Lo que pidió el equipo quedó para P18 (`DECISIONES_PENDIENTES.md`
  §H, #37 a #40):
  - Las preguntas de una plática sensibilizada se oyen repetitivas: piden preguntar de forma gradual (#37).
  - Error al agregar un familiar en la configuración inicial (#38).
  - Aspecto de app terminada (#39).
  - Panel del familiar con gráficas (#40).
- **Gasto en la API**:
  - Mediciones: US$0.082.
  - Prueba en el celular: no se midió, pero tenía un tope de US$1.00 en su API.
  - El total exacto se ve en la consola de Anthropic. Desde P17 lo mostrará la pantalla de administración.
- **Decisiones pendientes**:
  - #37 a #40, para P18.
  - #29: revisión humana de las respuestas de Cochi.
  - #1: ampliar el léxico con frases indirectas, con especialistas y un conjunto reservado.
  - Que la persona sepa si la IA está prendida (P17).
- **Errores míos**: ninguno nuevo en esta fase. Con la caché de Docker se aplicó lo aprendido el 25/11: una
  construcción a la vez.
- **Pruebas**:
  - `pytest`: 755 pasan (1 saltada, 7 xfail).
  - `jest`: 269.
  - `check_lenguaje`: 0 errores y 0 advertencias.
  - `/verificar-privacidad`: con el hallazgo corregido.
- **Uso de IA**: Claude Code con `prompts/P16_cochi_con_ia.md`, `/revisar-lenguaje`, `/verificar-privacidad` y
  `/cerrar-fase`. El equipo aprobó el plan y las frases, propuso la paráfrasis y eligió la decisión C, probó en su
  celular y aprobó los textos. Claude escribió la integración con Claude, las pruebas y las mediciones (gasto dentro
  del tope) y actualizó los documentos.

### 2026-11-26 · Fase 17 · APK instalable en la red local y error #38 (P17)
- **Hecho**:
  - **A · Documentos** (`c3808ed`): prompt de P17, numeración nueva de las fases (P17 APK, P18 administración, P19
    rediseño y preguntas de crisis graduales, P20 cuentas reales y modo real) y `docs/INSTALAR_APK.md`.
  - **B · App para Android** (`98f6ec5`):
    - Paquete `mx.corazonchilango.app`, versión 0.1.0, HTTP en la red local y permisos contenidos: sin
      almacenamiento, ventanas flotantes ni reproducción en segundo plano.
    - Pantalla «Servidor» en la entrada: se escribe la dirección de la computadora, se prueba y se guarda en el
      teléfono. Es lo único que la app guarda.
    - #38: el formulario del familiar dice debajo de cada campo qué revisar, y un 422 dice qué datos fallaron.
  - **C · Compilar** (`a640904`): `tools/compilar_apk.sh` corre del lado de Windows. Copia la app a `C:\cca`, genera
    el proyecto de Android y compila con Gradle (2 GB, solo arm64). El APK pesa 28 MB.
  - **D · Servidor** (`b8dcfe9`): API y voz con compose. La regla «Docker Desktop Backend» ya dejaba pasar el puerto
    8000, también en redes públicas; el riesgo quedó documentado. El APK se descarga por la red.
  - **E · Prueba en el teléfono** (Android 16, 26/11):
    - Se corrigió que la voz de Cochi dejara de oírse después de grabar.
    - Después, el equipo probó la plática por voz, las dos voces, Cochi con IA, el botón de crisis, el SOS y un
      recorrido general de las funciones principales, sin fallas.
    - La lista de verificación quedó en `docs/INSTALAR_APK.md` («Qué probar»).
- **Decisiones**:
  - **CMake 3.31.6 en el SDK de Android.** El 3.22.1 de fábrica trae un ninja que falla con rutas de más de 260
    caracteres.
  - **Solo arm64**, para que la compilación sea más corta y el APK más chico.
  - **En Android la grabadora ya no cambia el modo de audio** (`setAudioModeAsync`). Ese cambio solo se necesita en
    iPhone, y en Android dejaba sin sonido la voz de Cochi.
- **Revisión de la API después de la prueba con IA**:
  - 450 peticiones, sin errores del servidor ni fallas de Claude.
  - Solo un turno por voz rechazado: una grabación sin voz.
  - El registro no contiene texto de la plática.
  - Las respuestas que caen al guion y el gasto solo viven en la memoria de la API; los mostrará la pantalla de
    administración (P18).
- **Errores míos**: el modo de audio en Android, que no se vio en las pruebas con jest ni en el navegador. Solo salió
  en el teléfono. Desde ahora, cada cambio de audio nativo se prueba en el APK.
- **Decisiones pendientes**:
  - Que la persona sepa si la IA está prendida (pasa a P18, con los interruptores de administración).
  - #37, #39 y #40, para P19.
  - #29 y #1, sin cambios.
- **Pruebas**:
  - `pytest`: 755 pasan (1 saltada, 7 xfail). Servicio de voz: 24 pasan (5 saltadas, con el modelo real).
  - `jest`: 277. `tsc` y `expo-doctor` (20/20) sin problemas.
  - `check_lenguaje`: 0 errores y 0 advertencias. `/revisar-lenguaje`: textos nuevos sin hallazgos, aprobados por el equipo.
  - `/verificar-privacidad`: sin hallazgos. AsyncStorage solo guarda la dirección del servidor; la grabación nativa
    es en memoria (no usa `startFileRecording`) y la reproducción no guarda caché en disco.
- **Uso de IA**: Claude Code con `prompts/P17_apk_red_local.md`, `/revisar-lenguaje`, `/verificar-privacidad` y
  `/cerrar-fase`. El equipo aprobó el plan, liberó espacio, instaló el APK, probó en su teléfono y reportó la falla
  de la voz. Claude escribió la configuración de Android, la pantalla «Servidor», el arreglo del #38, el script de
  compilación y los documentos, encontró la causa de la falla de la voz en el código de expo-audio y la corrigió.

### 2026-11-26 · Fuera de fase · Documentos de entrega: funcionamiento lógico y respuestas a la retroalimentación
- **Hecho**:
  - **«Funcionamiento lógico de Corazón Chilango»** (PDF de 14 páginas y Word): la plática de punta a punta, las
    cuatro capas, los momentos difíciles, las señales, el sistema de alertas (reglas, niveles, 8 estados, plazos y
    escalamiento), consentimientos, contactos, privacidad y permisos. Lleva 11 diagramas y una página con tres
    capturas de la app.
  - **«Respuestas y decisiones de la etapa final»** (PDF de 7 páginas y Word): las tres preguntas escritas de la
    retroalimentación y las cuatro decisiones (metodología, infraestructura con costos, implementación y modelo).
  - **Formato**: sin numeración, porque se integran con otro documento. Los dos tienen índice con enlaces, marcadores
    y enlaces entre secciones. El Word tiene el texto y las tablas editables.
  - Quedaron en `entregas/` (fuera de git), con su armado en `entregas/construir/` (ver su `LEEME.md`).
  - Las capturas salen de `e2e/capturas/entrega.spec.ts`, contra la API aislada de pruebas.
  - `docs/06` §B y §C quedaron actualizados como fuente de las respuestas, junto con `docs/01` §7, `docs/02` §3,
    ARQUITECTURA §3, el backlog (P20) y DECISIONES_PENDIENTES (#14, #15, #32 y dos filas resueltas).
- **Decisiones del equipo (26/11)**:
  - **Fallecimiento**: la persona elige en la configuración inicial borrar su historial (por omisión) o dejar un
    resumen a un familiar. El familiar tiene «Resumen por fallecimiento», habilitado solo después de una semana sin
    platicar. Se construye en P20.
  - **Voz en producción**: local con la GPU del equipo al inicio y después una máquina con GPU en la nube (IaaS), por
    privacidad. Claude, como SaaS, solo con un contrato de cero retención.
  - El documento lleva tres capturas y no se pone numeración.
- **Propuestas de Claude que el equipo confirmó** (26/11), para completar la del fallecimiento:
  - Coordinación verifica el acta sin guardar copia; solo queda quién la verificó y cuándo.
  - La opción no se habilita con «Pausa / estoy de viaje» activa.
  - El resumen lleva la señal de cada semana y la continuidad; nunca texto.
- **Decisión pendiente**: los plazos de 30 días y 12 meses, con asesoría legal (#14).
- **Fuentes verificadas el 26/11**:
  - La LFPDPPP vigente se publicó en el DOF el 20/03/2025 y pide consentimiento expreso y por escrito para datos
    sensibles.
  - AWS, Google Cloud y Azure operan regiones en Querétaro.
  - La cuenta de Google Play cuesta US$25, una sola vez.
- **Pruebas**:
  - `check_lenguaje` sobre el texto de los dos documentos: 0 errores. Quedan dos avisos que son falsos positivos:
    «estable» habla de requisitos y «riesgo» va dentro de la pregunta del docente, citada.
  - Páginas, enlaces y marcadores revisados en los PDF.
  - El Word se revisó convirtiéndolo con LibreOffice (14 y 7 páginas).
- **Uso de IA**: Claude Code propuso el plan, que el equipo aprobó con cambios (la opción del familiar, la tabla de
  costos y la página de capturas). Escribió el contenido a partir de `docs/` y del código, armó los diagramas y el
  proceso que genera el PDF y el Word, y verificó las cifras contra `config_reglas.json` y las mediciones de P13 a
  P16.

### 2026-11-27 · Fase 18 · Pantalla de administración y aviso de IA a la persona (P18)
- **Hecho**:
  - **A · Documentos** (`28aabd2`):
    - Decisiones del equipo en el prompt.
    - Rol Administración en `docs/03` (casos 12 a 14).
    - Tablas nuevas en `docs/02`.
    - Pantallas en `docs/04`.
    - `docs/08` §2 y CLAUDE.md §2.
  - **B · API** (`bc6c1e5`):
    - **Contraseña:** solo su hash en `api/.env`, que escribe `scripts/clave_admin.py`. La sesión vive en memoria.
      Cada 3 fallos hay que esperar 5 min, luego 10 min y después 1 h.
    - **Rol Administración** en la matriz de permisos. No ve nada de una persona.
    - **Dos interruptores** (Cochi con IA y clasificador con IA), para todos, en `AjusteSistema`, una fila por
      cambio. Aplican desde la siguiente plática.
    - **Cifras de uso** por día real en `ContadorDiario`, solo números. El tope de gasto se compara con lo guardado.
    - **`/admin`**, con servicios, usuarios, uso, seguridad y parámetros, y «Probar Claude».
    - **Aviso de IA** (`ia_cochi`, `ia_clasificador`) al iniciar una plática.
    - «Reiniciar datos» no borra interruptores ni cifras.
  - **C · App** (`5a6198f`):
    - Botón «Administración» en la entrada y pantalla de contraseña.
    - Pantalla con servicios, interruptores con confirmación e historial, usuarios, uso de los últimos 7 días,
      seguridad y parámetros.
    - Aviso «En esta plática, Cochi usa inteligencia artificial.» con ícono; al tocarlo se abre «Qué pasa con lo que
      platica» en una ventana.
  - **D · Pruebas en pantalla** (`5f06273`): entrar, interruptores, permisos, aviso y accesibilidad de las dos
    pantallas nuevas. Las capturas llevaron a quitar un estado repetido y a mover la explicación a una ventana.
  - **E · Cierre**:
    - El equipo aprobó cuatro cambios de textos: «Encender», precisión sobre qué nombres se cambian, «posible
      crisis» y «nivel 3».
    - Revisión de privacidad sin hallazgos.
- **Decisiones del equipo (26/11)**:
  - La persona ve cuándo hay IA en su plática, con el texto aprobado.
  - El interruptor vale para todos y se guarda en la base.
  - Las cifras se guardan en la base, por día real. Se agrega `clock.ahora_real()` como única excepción al reloj
    simulado.
  - El tope de gasto se compara con lo guardado desde P18 y se cambia en `api/.env`.
  - La contraseña es temporal en esta etapa, con el bloqueo descrito arriba.
  - El APK nuevo se compila en P19.
- **Errores míos que se corrigieron**:
  - **Generador de `docs/API.md` con IA real.** Lo corrí fuera de las pruebas con la IA real de `api/.env` y llamó a
    Claude con datos ficticios, por centavos. Ahora apaga la IA y quita la clave mientras corre.
  - **Formato del hash.** El primero usaba `$`, y Docker Compose lo rompía al leer `api/.env`. Ahora usa `:`.
  - **Clave real en la API de pruebas.** La API aislada de las pruebas en pantalla leía la clave real de `api/.env`,
    porque monta `api/`; venía desde P16. No hubo gasto. `compose.yaml` ahora le deja la clave vacía y la IA apagada.
- **Decisiones pendientes**:
  - La contraseña definitiva y las cuentas reales, en P20.
  - Confirmar con IA real, en la demo del equipo, que apagar desde la pantalla cambia la siguiente plática. Está
    probado con un Claude falso y en pantalla sin clave.
  - #37, #39 y #40, en P19.
- **Pruebas**:
  - `pytest`: 774 pasan (1 saltada, 7 xfail), 19 de ellas nuevas.
  - `jest`: 285, 8 nuevas. `tsc` sin errores.
  - Pruebas en pantalla: 15 pasan (2 de voz se saltan sin el servicio de voz).
  - `check_lenguaje`: 0 errores. `verificar_diccionario`: 0 diferencias.
- **Uso de IA**: Claude Code con `prompts/P18_pantalla_administracion.md`, `/revisar-lenguaje`, `/verificar-privacidad` y
  `/cerrar-fase`. El equipo decidió el aviso a la persona, el interruptor global, las cifras en la base, la contraseña
  temporal y el bloqueo, y aprobó los textos. Claude escribió la API, la app, las pruebas y los documentos, y encontró
  y corrigió los tres errores de arriba.

### 2026-11-28 · Fase 19 · Rediseño, panel del familiar, preguntas graduales y medicamentos (P19)
- **Hecho**:
  - **A · Documentos** (`c28290c`): decisiones del equipo del 27/11 sobre #37, #39 y #40 en `docs/01`, `02`, `03`,
    `04` y `08`, bocetos y el prompt de la fase.
  - **B · Preguntas graduales** (`27ed305`): fuera de crisis, cada turno sensible avanza un paso: «¿Se ha sentido
    mal estos días?…», «Ya veo. Cuénteme más…» y, al tercero, la pregunta directa (una vez por plática). Una frase
    de crisis en cualquier paso va al protocolo en ese mismo turno. El léxico sigue en 33/33.
  - **C · API** (`e62b0a4`):
    - Medicamentos con propuesta del familiar principal y confirmación de la persona (regla 5c). Solo nombre y hora;
      la API rechaza la dosis.
    - Series del panel: señales por día, días con plática por semana (2 o 4 semanas), semana habitual y «le ayudó».
    - «Eventos de {nombre}», solo para el principal: fechas, señales, estados y acciones de alertas, permisos,
      contactos y tomas. Sin texto de pláticas, notas ni motivos.
    - Columnas nuevas de medicamentos que se agregan al arrancar, sin borrar datos.
  - **D · Persona mayor** (`e80eb95`): Platicar más simple (saludo, «Toque y hable», próximo recordatorio y SOS);
    los permisos y «Dejar de compartir» pasan a Ajustes; «Mis medicamentos» con avisos en el teléfono.
  - **E · Familiar** (`6a7fbf8`): el Resumen pasa a ser el Panel, con cuatro gráficas propias (sin librerías): solo
    conteos de días, ícono y palabra en cada día, «Ver en texto», filas de 56 dp y la leyenda fija. Pantallas
    «Eventos de {nombre}» y «Proponer un medicamento». Pruebas en pantalla y capturas.
  - **F · APK 0.2.0** (`a5b5c13`): avisos de medicamentos con su canal y sonido; solo los permisos necesarios
    (se bloquearon los de notificaciones push y contadores del ícono que traía la librería).
  - **G · Cierre**:
    - El usuario aprobó tres cambios de textos: «Confirmó la toma de {medicamento}», la confianza en las señales
      de los eventos (la API ahora la manda; sin confianza se muestra inconclusa) y «Su semana habitual».
    - Revisión de privacidad sin hallazgos.
    - `docs/API.md` regenerado (con la IA apagada).
- **Prueba en el celular (28/11)**: filas 11 a 16 de `docs/INSTALAR_APK.md` funcionaron, incluido el aviso del
  medicamento con la pantalla bloqueada.
- **Decisiones del equipo y del usuario**:
  - Preguntas graduales en tres pasos, provisionales hasta validarlas con especialistas (#1, #2).
  - El aviso del medicamento lleva el nombre, también con la pantalla bloqueada (27/11).
  - La hora del medicamento se podrá escribir a mano y con botones; se ven las dos opciones (28/11, #41).
- **Errores míos que se corrigieron**:
  - **Nombres de ruta repetidos.** La pestaña «Panel» del familiar se llamaba igual que el Panel de demo, y el botón
    «Hora de demo» abría la pestaña. La ruta de la pestaña ahora es `PanelFamiliar`.
  - **Cambiar el periodo recargaba todo el panel.** El refresco cada 30 s ahora usa una referencia y solo recarga lo
    del periodo.
  - **Permisos de más en el APK.** La librería de avisos agregaba los de notificaciones push y contadores del ícono;
    se bloquearon y se recompiló.
- **Decisiones pendientes** (`docs/DECISIONES_PENDIENTES.md`, sección I, para la siguiente fase):
  - #41 Hora del medicamento escrita a mano, junto a los botones.
  - #42 Contactos nuevos del familiar: el teléfono no responde; 10 dígitos sin espacios y la app agrega el +52.
  - #43 El teclado tapa la caja de texto; que suba con el teclado, como en WhatsApp.
  - #44 Agregar rasgos en «Así me gusta platicar», con la confirmación de la persona.
  - #45 Alarmas exactas (`SCHEDULE_EXACT_ALARM`): sin ese permiso el aviso puede llegar unos minutos tarde.
  - Validar con especialistas las preguntas graduales (#37).
- **Pruebas**:
  - `pytest`: 803 pasan (1 saltada, 7 xfail), 29 nuevas. Evaluación de crisis 33/33.
  - `jest`: 307 pasan, 22 nuevas. `tsc` sin errores.
  - Pruebas en pantalla: escenarios y accesibilidad 11/11 en el paso E (no se repitieron tras los tres cambios de
    texto del cierre, que cubren `jest` y `pytest`).
  - `check_lenguaje`: 0 errores. `verificar_diccionario`: 0 diferencias.
- **Uso de IA**: Claude Code con `prompts/P19_rediseno_panel_y_medicamentos.md`, `/revisar-lenguaje`,
  `/verificar-privacidad` y `/cerrar-fase`. El equipo decidió las preguntas graduales, el rediseño y el contenido del
  aviso; el usuario probó el APK y aprobó los textos. Claude escribió los documentos, la API, la app, las gráficas,
  las pruebas y el APK, y encontró y corrigió los tres errores de arriba.

### 2026-11-28 · Fase 20 · Ajustes del celular (P20)
- **Hecho**:
  - **A · Documentos** (`51af762`): este prompt, backlog (P20 ajustes; las cuentas reales y el modo real pasan a
    P21), `docs/02`, `03` (casos 17 y 18), `04` (puntos 6, 8b, 8c y §6), `09` (§2 y §3) y decisiones #41–#45.
  - **B · API** (`c0af0a2`):
    - Teléfono de un contacto nuevo con 10 dígitos («5500000441»), guardado como `+52 55 0000 0441`; sigue
      exigiendo un número ficticio. El mensaje de error pasó de «Usa…» a trato de usted.
    - La persona agrega cualquiera de los 8 campos de su ficha (queda confirmado); el familiar principal lo propone
      (queda propuesto hasta el «Sí» de ella); 403 para los demás. Nombre y trato reemplazan al anterior.
    - Cochi recibe todos los rasgos confirmados de un campo, no solo el último.
  - **C · App** (`53e70ed`):
    - Hora del medicamento escrita a mano (los «:» se ponen solos) con los cuatro botones debajo; no se guarda una
      hora que no existe.
    - Teléfono: solo dígitos, hasta 10; dice cuántos faltan; la app agrega el +52.
    - Teclado: `react-native-keyboard-controller` (con `react-native-reanimated` y `react-native-worklets`) en
      `Pantalla` y en la plática; la caja enfocada queda arriba del teclado.
    - «Agregar algo» en «Así me gusta platicar» y «Proponer algo» en la ficha del familiar.
  - **D · Pruebas en pantalla** (`70fcc4c`): cuatro recorridos nuevos, accesibilidad de las pantallas nuevas y nueve
    capturas revisadas.
  - **E · APK 0.3.0** (`4611258`): mismos permisos que el de P19.
  - **F · Cierre**: revisión de privacidad con un hallazgo, corregido (abajo); textos aprobados en dos tandas.
- **Prueba en el celular (28/11)**: filas 17 a 21 de `docs/INSTALAR_APK.md` funcionaron. El teclado ya no tapa lo
  que se escribe; la hora escrita, el contacto con 10 dígitos y los rasgos funcionan; el aviso del medicamento sonó
  a la hora exacta, sin retraso.
- **Decisiones del usuario (28/11)**:
  - P20 son estos ajustes; las cuentas reales y el modo real pasan a P21.
  - La hora se escribe y también se mueve con botones: las dos opciones a la vista (#41).
  - Agregan rasgos la persona (confirmados) y el familiar principal (propuestos) (#44).
  - No se pide el permiso de alarmas exactas (#45): en la prueba no hizo falta.
  - Textos aprobados: la ayuda de la hora aclara mañana y noche («0730 son las 7:30 de la mañana y 1930, las 7:30 de
    la noche») y el error pide «los cuatro números de la hora».
- **Errores que se corrigieron**:
  - **Privacidad (encontrado en la revisión de cierre, venía de P16).** «Palabras suyas» llegaba al clasificador con
    IA sin quitar teléfonos ni correos (a Cochi sí se le quitaban). Con P20 la persona puede escribir ese campo a
    mano, así que se corrigió en `conversation/sesiones.py` con su prueba. No salió ningún dato real: solo hay datos
    ficticios y la IA no se llamó fuera de las pruebas.
  - **Rasgos repetidos (venía de antes).** Si había dos rasgos confirmados del mismo campo, Cochi solo recibía el
    último.
  - **Míos en P20:** la ayuda del formulario de contacto seguía diciendo «+52 55 0000 0441» (lo mostró una captura);
    la caja de texto y la opción elegida tenían el mismo nombre para el lector de pantalla (ahora «Escriba aquí:
    {campo}»).
- **Decisiones pendientes**:
  - #45: volver a medir el aviso con el teléfono ahorrando batería (P21).
  - P21: cuentas reales y modo real.
- **Pruebas**:
  - `pytest`: 838 pasan (1 saltada, 7 xfail), 35 nuevas. Evaluación de crisis 33/33.
  - `jest`: 314 pasan, 7 nuevas. `tsc` y `expo-doctor` (20/20) sin errores.
  - Pruebas en pantalla: P20, accesibilidad y escenarios 15/15.
  - `check_lenguaje`: 0 errores. `verificar_diccionario`: 0 diferencias.
- **Uso de IA**: Claude Code con `prompts/P20_ajustes_del_celular.md`, `/revisar-lenguaje`, `/verificar-privacidad` y
  `/cerrar-fase`. El usuario pidió los cuatro ajustes tras probar el APK 0.2.0, decidió cómo resolver cada uno, aprobó
  los textos y probó el APK 0.3.0. Claude escribió los documentos, la API, la app, las pruebas y el APK, y encontró y
  corrigió los errores de arriba.

### 2026-11-28 · Fase 21 · Cuentas y modo real en la red local (P21)
- **Hecho**:
  - **A · Documentos** (`a50f4aa`, `104177b`): `docs/01` §9, `02` (Cuenta, SesionApp, AceptacionAviso), `03` (rol del
    cuidador y casos 19 a 24), `04` (puntos 1a–1f, 7a y 8e), `08`, `09`, CLAUDE.md, backlog (P21 y P22) y el
    borrador del aviso de privacidad (`docs/aviso_privacidad_borrador.md`, copia en `entregas/`).
  - **B · API** (`62dc9f8`):
    - Un usuario por persona. La persona mayor entra con su teléfono y un PIN de 8 dígitos (sin los fáciles de
      adivinar); familiares y Coordinación con correo y contraseña. En la base solo hashes (scrypt para PIN y
      contraseñas, sha256 para tokens y códigos).
    - Registro por la persona o por un cuidador; el cuidador no ve nada hasta que ella entra, acepta el aviso y lo
      autoriza (Cochi pregunta primero por él).
    - Sesión con token hasta «Cerrar sesión»; bloqueo de 5 min, 10 min y 1 h sin revelar si la cuenta existe.
    - Código de invitación legible (`K7M4-Q2XP`), un solo uso, 72 h, con su propio límite de intentos.
    - El principal cambia el PIN olvidado; queda quién y cuándo, y Cochi lo dice una vez.
    - `MODO=real`: sin `X-Demo-User`, `/auth/demo` ni `/demo/*`; hora real con revisión de plazos cada minuto;
      respaldo diario de la base (7 copias); `scripts/crear_coordinacion.py`. La demo sigue igual.
    - `docs/API.md` con una sección «Modo real (P21)» generada con un segundo recorrido.
  - **C · App** (`f451324`): bienvenida «¿Quién va a registrarse?», registro de la persona y del cuidador, entrar,
    aviso de privacidad, sesión guardada (solo el token, cifrado con `expo-secure-store`), «Cerrar sesión»,
    «Esperando que {nombre} confirme», código de invitación con «Compartir» y «Cambiar el PIN de {nombre}».
  - **D · Pruebas en pantalla** (`2c3e58e`): API aislada en modo real (`api-e2e-real`,
    `MODO_E2E=real ./e2e/correr.sh pruebas/modo_real.spec.ts`), accesibilidad de 9 pantallas nuevas y 11 capturas.
  - **E · APK 0.4.0** (`476c638`): elige el modo según el servidor; mismos permisos que el de P20.
  - **F · Cierre**: revisión de privacidad sin hallazgos; `ARQUITECTURA.md` actualizado.
- **Prueba en el celular (28/11)**: filas 22 a 28 de `docs/INSTALAR_APK.md` funcionaron (registro de la persona y del
  cuidador, sesión guardada, código compartido por WhatsApp, entrar con el código, aviso, autorización por Cochi y
  cambio de PIN).
- **Decisiones del usuario (28/11)**:
  - P21 cuentas y modo real; P22 avisos push, correo real y baja por fallecimiento.
  - Un usuario por persona; registro por la persona o por un cuidador; PIN de 8 dígitos, que se pide solo al cerrar
    sesión; la persona entra con su teléfono; el principal cambia el PIN olvidado.
  - La IA no se bloquea en modo real mientras solo haya datos ficticios; el lanzamiento usará otra cuenta de Claude
    con contrato de cero retención.
  - Aviso de privacidad: borrador de Claude, provisional en la app, con copia en `entregas/`.
  - Textos aprobados en dos tandas (los de la app y cuatro ajustes de claridad).
- **Errores que se corrigieron**:
  - **Revisión de seguridad (paso B)**: la activación de la demo seguía abierta en modo real y permitía adivinar
    códigos sin límite (alta); el cuidador seguía agregando familiares después de que la persona le dijera que no
    (media); la lista en memoria de intentos sin cuenta no tenía tope (baja). Corregidos con prueba.
  - **Permisos de más en el APK**: `expo-secure-store` traía los de huella y rostro; se bloquearon y se recompiló.
  - **Coordinación y el aviso**: el aviso es para la persona y los familiares; Coordinación es personal del piloto.
- **Decisiones pendientes** (`docs/DECISIONES_PENDIENTES.md`):
  - §J: revisión legal del aviso (#46), consentimiento electrónico (#47), cambio de PIN por el principal (#48),
    HTTP en la red local (#49), teléfono sin verificar (#50), bloqueo como molestia (#51), mismo PIN en muchas
    cuentas (#52).
  - §K, de la prueba del 28/11, para la siguiente fase: alertas que tardan (#53); un aviso a Violeta que no apareció
    en su panel (#54, revisar antes de corregir); botones «Llamar» y «Pedir que me llame» en Mi familia (#55);
    actualizar deslizando en todas las vistas (#56); teléfonos sin el +52 y cualquier celular (#57, choca con la
    regla 10); frases o técnicas de acompañamiento después del aviso de crisis (#58, con especialistas).
- **Pruebas**:
  - `pytest`: 868 pasan (1 saltada, 7 xfail), 30 nuevas. Evaluación de crisis 33/33.
  - `jest`: 325 pasan, 11 nuevas. `tsc` y `expo-doctor` (20/20) sin errores.
  - Pruebas en pantalla: modo real 4/4 y demo 20/20 (escenarios, accesibilidad, P20 y administración).
  - `check_lenguaje`: 0 errores. `verificar_diccionario`: 0 diferencias.
- **Uso de IA**: Claude Code con `prompts/P21_cuentas_y_modo_real.md`, `/revisar-lenguaje`, `/verificar-privacidad` y
  `/cerrar-fase`. La revisión de seguridad se hizo a mano porque `/security-review` necesita una rama con remoto. El
  usuario definió el modelo de usuarios y el registro, el PIN, que la IA no se bloquee, aprobó los textos y probó el
  APK. Claude escribió los documentos, el borrador del aviso, la API, la app, las pruebas y el APK, y encontró y
  corrigió los errores de arriba.

### 2026-11-28 · Fase 22 · Ajustes de la prueba en modo real (P22)
- **Hecho**:
  - **A · Documentos e investigación** (`f8653d4`): `docs/01` (R1 desde Mi familia), `02`, `03` (caso 25), `04` (Mi
    familia, actualizar deslizando, teléfonos), `08` §4 (reglas 8 y 10 y las 10 frases de acompañamiento con fuentes:
    primeros auxilios psicológicos de la OMS, plan de seguridad de Stanley y Brown, anclaje y respiración pausada,
    guías para hablar con alguien en crisis), CLAUDE.md regla 10, backlog (P22 y P23) y decisiones #53–#58.
  - **B · API** (`864d69e`):
    - #54 reproducido: si la persona nombraba a alguien de su lista sin acceso, el aviso se iba al principal y Cochi
      decía «le aviso a Violeta». Ahora Cochi dice que esa persona aún no tiene acceso y pregunta si se lo da (o que
      aún no activa su cuenta). Sin el permiso de compartir no se avisa ni se dice que se avisó.
    - #57: teléfonos de 10 dígitos sin «+52», cualquier celular; semilla en 10 dígitos; las bases anteriores se
      convierten al arrancar (también la `demo.db`, sin borrar nada).
    - #55: la persona ve el teléfono de sus familiares autorizados; `POST /personas/{id}/pedir-llamada` crea la R1.
    - #58: `crisis.acompanamiento` con las 10 frases aprobadas, una por turno sin repetirse (también en inminente); la
      guía de seguridad vuelve solo cuando el léxico detecta crisis.
  - **C · App** (`6f60a22`): actualizar deslizando en todas las vistas con datos; refresco cada 15 s en Alertas y
    Panel; el área del familiar recarga sus personas (el cuidador ya no se queda en «Esperando…»); «Llamar a {nombre}»
    y «Pedir a {nombre} que me llame» en Mi familia; teléfonos mostrados «55 1234 5678» y marcados con 10 dígitos.
  - **D · Pruebas en pantalla** (`cda3473`) y textos aprobados (`584275b`).
  - **E · APK**: no se hizo; pasa al inicio de P23 (decisión del usuario).
  - **F · Cierre**: revisión de privacidad sin hallazgos (los celulares de 10 dígitos se ocultan antes de llegar a la
    IA; la persona solo ve los teléfonos de sus autorizados).
- **Decisiones del usuario (28/11)**: P22 ajustes y P23 avisos y baja; cualquier celular de 10 dígitos sin «+52»
  (correos `@ejemplo.com`); «Pedir que me llame» = R1 nivel 1; en crisis también rotan las frases en inminente y la
  guía se repite según el léxico; las 10 frases aprobadas; P22 sin APK.
- **Errores que se corrigieron**: el aviso por nombre a un familiar sin acceso se iba a otra persona (#54); el área
  del familiar no volvía a pedir sus personas; dos textos que mencionaban una plática fuera de ella o una pregunta
  distinta (revisión de lenguaje); pruebas que esperaban el «+52».
- **Decisiones pendientes**: la prueba en el teléfono de P22 (inicio de P23); validar las frases de acompañamiento con
  especialistas (#2); una prueba intermitente de la app (#59); #49 (HTTP en la red local) pesa más con números
  reales.
- **Pruebas**:
  - `pytest`: 891 pasan (1 saltada, 7 xfail), 23 nuevas. Evaluación de crisis 33/33.
  - `jest`: 330 pasan, 5 nuevas (una falló una vez y no se repitió, #59). `tsc` sin errores.
  - Pruebas en pantalla: P22 3/3, demo 21/21 (escenarios, accesibilidad, P20 y administración), modo real 4/4.
  - `check_lenguaje`: 0 errores. `verificar_diccionario`: 0 diferencias.
- **Uso de IA**: Claude Code con `prompts/P22_ajustes_modo_real.md`, búsqueda web (fuentes de las frases de crisis),
  `/revisar-lenguaje`, `/verificar-privacidad` y `/cerrar-fase`. El usuario observó los problemas en el teléfono,
  decidió cómo resolverlos, aprobó las 10 frases y los textos, y decidió dejar el APK para P23. Claude investigó y
  citó las técnicas, escribió los documentos, la API, la app y las pruebas, y reprodujo y corrigió #54.

### 2026-11-29 · Fase 23 · Prueba de P22, avisos push y correo real (P23)
- **Hecho**:
  - **A · Documentos y APK 0.5.0** (`1f1be13`): guía `docs/CONFIGURAR_AVISOS_Y_CORREO.md` (Firebase y Gmail), filas
    29–35 para probar P22, correos reales aceptados para probar con los del equipo (regla 10) y P24 para la baja.
  - **B · API** (`0a346b2`): avisos push con Firebase Cloud Messaging (HTTP v1, firma propia con `cryptography`, sin el
    SDK de Google) disparados en `repositorio.guardar_eventos` y mandados al confirmar; el texto es fijo y sin nombres.
    Código de invitación por correo, «Olvidé mi PIN» con código de 8 dígitos al correo ligado, correo por SMTP y
    buzón de pruebas Mailpit. Decisiones #62–#67.
  - **C · App** (`14a1a4e`): permiso de avisos y registro del teléfono (familiar y Coordinación), tocar el aviso abre
    Alertas, «Olvidé mi PIN». **D · Pruebas en pantalla** (`a0a675a`) con el buzón de pruebas y textos aprobados.
  - **E · APK 0.6.0** (`7dc7aa3`) con Firebase; el usuario lo probó el 29/11 (filas 29–43 de `docs/INSTALAR_APK.md`).
  - **Ajustes de esa prueba** (decisiones #68–#72, aprobadas el 29/11):
    - #68 (`a76f208`): el servidor muestra cada tanda de avisos (cuántos, cuánto tardaron, códigos de Firebase, cuántos
      sin teléfono), sin nombres ni tokens; registrar el mismo teléfono dos veces a la vez ya no da 500 (UPSERT). La
      demora venía de usar un solo teléfono para todas las cuentas: al cerrar sesión se borra.
    - #69 (`4a0e22b`): «No puedo atender» también para quien recibió la alerta sin tenerla asignada (no la pasa; al
      escalar se le salta); «Descarté» pide confirmación porque cierra la alerta para todos.
    - #70 (`e09f6a6`): una R4 alta que fue directo a Coordinación (su contacto para momentos difíciles) pasa a la
      familia si Coordinación no confirma contacto en 1.5 h, y vuelve a Coordinación después del último familiar.
      Se corrigió que, con esa cadena, el aviso de inminente dejaba fuera al último familiar. Coordinación se llama
      «Coordinación CC» (`COORDINACION_NAME`).
    - #71: sin cambio (un familiar dado de alta después recibe la alerta cuando le escala; comprobado).
    - #72 (`4dea585`): al autorizar a un familiar, Cochi (o Mi familia) pregunta una vez si será su contacto para
      momentos difíciles; nota en la configuración inicial.
  - **Decisiones pendientes respondidas** en el documento «Decisiones pendientes — Corazón Chilango» y pasadas a
    `docs/DECISIONES_PENDIENTES.md` §O (`656bd4b`). Orden aceptado: P24 retroalimentación docente (SIE), P25 aviso
    de privacidad, decisiones del 29/11 y carpeta `especialistas/`, P26 baja por fallecimiento.
  - **F · Cierre**: revisión de privacidad sin hallazgos (a Firebase solo va el identificador del teléfono y un texto
    fijo; al correo, un código; los registros solo cuentan; en el teléfono solo se guardan la dirección del servidor y
    el token de sesión). Revisión de seguridad del código de recuperación: generado con `secrets`, guardado con
    scrypt, 3 intentos, 3 por hora, misma respuesta y mismo tiempo exista o no la cuenta, nunca en registros.
    Dos hallazgos, aplicados con OK del usuario: **S1**, al poner un PIN nuevo (con el código o por el principal) se
    cierran las sesiones de antes de la persona; **S2**, el intento se aparta y el código se usa en un solo paso en
    la base (varios a la vez no pasan de 3 y un código solo entra una vez; probado con hilos sobre una base en archivo).
- **Decisiones del usuario (29/11)**: #62–#67, #68–#72 con las propuestas recomendadas, textos aprobados en
  /revisar-lenguaje, respuestas a #10–#61, el SOS se queda (se reduce el bloque del encabezado), P25 con carpeta
  `especialistas/`, S1 y S2 aplicados y el APK 0.7.0 al empezar P24.
- **Errores que se corrigieron**: 500 al registrar el teléfono dos veces a la vez; sesiones abiertas tras cambiar el
  PIN (S1) y una carrera en los intentos del código (S2); Descartar se usaba como «No puedo»
  y cerraba la alerta; la R4 alta con Coordinación se quedaba sin plazo; el último familiar sin aviso en inminente con
  esa cadena.
- **Decisiones pendientes**: volver a probar los avisos push (filas 37–39) con un teléfono por cuenta y el registro del
  servidor; especialistas (#1–#8); aviso de privacidad y revisión legal (#46, #47, #60); HTTPS en la red local (#49).
- **Pruebas**:
  - `pytest`: 987 pasan (1 saltada, 7 xfail), 96 nuevas en P23. Evaluación de crisis 33/33.
  - `jest`: 358 pasan, 28 nuevas. `tsc` sin errores; `expo-doctor` 20/20.
  - Pruebas en pantalla: demo 23/23, modo real 7/7 (P23 3/3, con el buzón de pruebas).
  - `check_lenguaje`: 0 errores en `app/src`. `verificar_diccionario`: 0 diferencias.
- **Uso de IA**: Claude Code con `prompts/P23_avisos_push_y_correo.md`, `/revisar-lenguaje`, `/verificar-privacidad` y
  `/cerrar-fase`; Claude Docs para el documento de decisiones. El usuario configuró Firebase y Gmail, probó el APK en
  el teléfono, observó los problemas de avisos y escalamiento, decidió las soluciones y aprobó los textos. Claude leyó
  el registro del servidor y la base (solo lectura), reprodujo cada problema con pruebas y escribió la API, la app,
  las pruebas y los documentos.

### 2026-11-29 · Fase 24 · Retroalimentación docente de la sección SIE (P24)
- **Hecho**:
  - **A · APK 0.7.0** (`d80023d`) con #69–#72 y «Coordinación CC»; filas 44–52 de `docs/INSTALAR_APK.md` (el usuario las
    probó el 29/11: todo funcionó, también los avisos push con un teléfono por cuenta). Prompt
    `prompts/P24_retro_docente.md` y decisiones #73–#76.
  - **B · Contacto único en la API** (`2ed3fa7`, pieza 3): el teléfono identifica al contacto (índice único); parentesco,
    apodos y nombre dado en el vínculo; si el teléfono ya existe solo se crea el vínculo y el contacto lo acepta (en su
    app o con su código y su contraseña de siempre); misma respuesta exista o no (id sin el nombre); código ligado a la
    persona que invita; cambio de teléfono por el propio contacto o por el principal sin cuenta, registrado sin números;
    migración que pasa los apodos y reporta repetidos sin fusionar.
  - **C · La app** (`0bdde47`): invitaciones arriba de Alertas y de «¿A quién quiere ver?», «Mi teléfono» y «Corregir su
    teléfono»; la prueba en pantalla encontró que el aviso de «Aceptar» se perdía al pasar a dos personas (corregido).
  - **D · Indicadores de Coordinación** (`36c3f03`, pieza 4): atendidas a tiempo, tiempo para cerrarlas y llegan a
    Coordinación, 28 días, por nivel y semana, mínimo 5 alertas, sin nombres; lista por vencimiento.
  - **E · Sección SIE** (`161dbb1`, piezas 1, 2, 5 y 6): `docs/10_seccion_SIE.md` y su PDF y Word; precios oficiales de
    Azure en Querétaro (29/11, responde #32) y LFPDPPP vigente artículo por artículo.
  - **Documento integrado** (29/11, a pedido del usuario): `entregas/07_corazon_chilango_integrado.pdf` y `.docx`, 25
    páginas, sin numeración, con el estilo de los documentos de entrega; une y actualiza los seis documentos anteriores
    (01 a 06) sin repetir información ni diagramas. Capturas de la app actualizadas (`entregas/img/entrega-*.png`).
  - **F · Cierre**: revisión de privacidad sin hallazgos graves (indicadores agregados con mínimo 5; eventos de teléfono
    sin números; la invitación solo muestra a la persona que invita su nombre de pila y el parentesco que dio).
- **Decisiones del usuario (29/11)**: orden P24 a P26, #73–#76, textos aprobados en /revisar-lenguaje, documento
  integrado de unas 30 páginas.
- **Errores que se corrigieron**: `/familiar/personas` iba a mostrar a quien todavía no acepta; el código de activación
  tomaba el primer vínculo pendiente del contacto; la migración perdía cambios con una sola conexión (inspector del
  motor); el aviso de «Aceptar» se perdía al cambiar de pantalla.
- **Decisiones pendientes**: los contactos creados antes de P24 conservan un id con su nombre (`F-LUCIA`), que se
  revela si otra persona agrega ese teléfono (menor; datos de prueba); elegir entre el presupuesto del 27/11 y la
  cotización en Querétaro; especialistas (#1–#8), revisión legal (#46, #47) y HTTPS (#49) en P25.
- **Pruebas**:
  - `pytest`: 1,013 pasan (1 saltada, 7 xfail), 26 nuevas en P24. Evaluación de crisis 33/33.
  - `jest`: 369 pasan, 11 nuevas. `tsc` sin errores.
  - Pruebas en pantalla: demo 23/23, modo real 8/8 (P24 1/1).
  - `check_lenguaje`: 0 errores. `verificar_diccionario`: 0 diferencias.
- **Uso de IA**: Claude Code con `prompts/P24_retro_docente.md`, `/revisar-lenguaje`, `/verificar-privacidad` y
  `/cerrar-fase`; consulta de la API oficial de precios de Azure y del texto vigente de la LFPDPPP. El usuario pidió
  las piezas, decidió #73–#76, aprobó los textos, probó el APK y pidió el documento integrado. Claude escribió la API,
  la app, las pruebas, los documentos y los diagramas, y verificó cada cifra en su fuente.

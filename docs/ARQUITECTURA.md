# Arquitectura · Corazón Chilango

Prototipo demostrable con datos ficticios (piloto Coyoacán). Un monorepo con una **app** (Expo: React Native con
soporte web), una **API** (FastAPI + SQLModel) organizada como **TPS, CRM y MIS**, y una base **SQLite**. Las reglas
viven en un **dominio puro** (sin FastAPI) que se prueba aparte. Lo que en un piloto real sería un servicio externo
(correo, notificaciones) aquí está simulado o es trabajo futuro, y así se declara en la app. La voz corre en un
servicio propio (P15), sin servicios de otras empresas; la IA (Claude, P16) está apagada por omisión.

## 1. Componentes

```mermaid
flowchart TB
  subgraph Aparato["Teléfono o navegador"]
    APP["App Expo (React Native + web)<br/>Persona mayor · Familiar · Coordinación<br/>Panel de demo (solo en modo demo)"]
    TTS["Voz del propio aparato, de respaldo<br/>(expo-speech, solo voces locales)"]
    MIC["Micrófono (expo-audio)<br/>la grabación solo en memoria"]
  end

  subgraph Servidor["API (FastAPI, Docker)"]
    HTTP["Routers HTTP<br/>usuario simulado: X-Demo-User"]
    TPS["TPS<br/>sesiones · alertas · acciones · eventos"]
    CRM["CRM<br/>personas · familiares · vínculos<br/>consentimientos · ficha · contactos"]
    MIS["MIS (calcula, no guarda)<br/>tendencia · continuidad · línea base<br/>evolución · pendientes"]
    DOM["Dominio puro<br/>reglas R1–R5 · estados · plazos · permisos<br/>léxico de crisis · clasificador · guion de Cochi"]
    RELOJ["Reloj simulado"]
    DB[("SQLite<br/>sin texto de las pláticas")]
  end

  VOZ["Servicio de voz propio (P15, Docker)<br/>Whisper large-v3-turbo en GPU: voz → texto<br/>Kokoro-82M en procesador: voz de Cochi (dora · alex)<br/>todo en memoria, sin conexión"]
  IA["Claude (Anthropic), P16<br/>Sonnet 5.5 conversa · Haiku 5.5 da la señal<br/>apagada por omisión · solo texto seudonimizado"]
  CORREO["Correo de activación<br/>(simulado: buzón en el Panel)"]

  APP -- "HTTPS · JSON" --> HTTP
  APP --> TTS
  APP --> MIC
  HTTP --> TPS
  HTTP --> CRM
  HTTP --> MIS
  TPS --> DOM
  CRM --> DOM
  MIS --> DOM
  DOM --> RELOJ
  TPS --> DB
  CRM --> DB
  MIS -. "solo lee" .-> DB
  HTTP -- "audio del turno · texto de Cochi" --> VOZ
  DOM -- "texto seudonimizado (si COCHI_IA)" --> IA
  CRM -.-> CORREO

  classDef externo stroke-dasharray: 6 4
  class CORREO externo
```

Las líneas y los bordes punteados son componentes externos que hoy están simulados o son trabajo futuro (tabla de la
§4). El texto de una plática solo viaja de la app a la API durante el turno y se descarta: no llega a la base, a los
registros ni a las respuestas para el familiar o Coordinación (`api/tests/test_privacidad.py`).

| Pieza | Dónde está | Qué hace |
|-------|-----------|----------|
| App | `app/src/` | Pantallas por perfil (`screens/`), navegación (`navigation/`), textos visibles en un solo archivo (`copy/es-MX.ts`), tema accesible (`theme/`), voz (`voz/`) y estado de la sesión y la demo (`state/`) |
| Routers | `api/app/routers/` | Solo traducen HTTP ↔ dominio y revisan permisos con `exigir(...)` |
| TPS | `api/app/models/tps.py`, `servicios/alertas.py`, `conversation/` | Pláticas, alertas, acciones y eventos, con fecha, responsable y estado |
| CRM | `api/app/models/crm.py`, `routers/personas.py`, `servicios/contactos.py` | Personas, familiares, vínculos, consentimientos, ficha y contactos nuevos |
| MIS | `api/app/domain/mis.py`, `routers/mis.py` | Tendencia semanal, continuidad, línea base, evolución y pendientes, calculados desde TPS y CRM |
| Dominio | `api/app/domain/` | Reglas, máquina de estados (8 estados), plazos y escalamiento, matriz de permisos, léxico de crisis, clasificador, horario y seudonimización. Sin FastAPI |
| Reloj | `api/app/domain/clock.py` | Toda la lógica de tiempo usa este reloj; el Panel de demo lo adelanta para mostrar vencimientos |
| Datos | `data/seed/` | Semilla ficticia, umbrales (`config_reglas.json`), guion de Cochi y léxicos |

## 2. Un turno de plática

```mermaid
sequenceDiagram
  autonumber
  actor P as Persona mayor
  participant A as App
  participant S as API · sesiones (memoria)
  participant L as Léxico de crisis
  participant C as Clasificador experimental
  participant R as Reglas y estados
  participant G as Guion de Cochi + filtro de salida
  participant B as SQLite

  P->>A: Escribe o toca una frase
  A->>S: POST /sesiones/{id}/turno (el texto solo vive en memoria)
  S->>L: ¿Dice algo que preocupa? (cada turno, antes de clasificar)
  opt Con consentimiento compartir_familiar
    S->>C: Etiqueta, confianza e intención (su posible crisis sensibiliza el léxico, no sube el nivel)
  end
  alt Crisis alta (nivel 3) o inminente (nivel 4)
    S->>R: R4, solo con el consentimiento aviso_en_crisis
    R->>B: Alerta y EventoAlerta (sin texto)
    S->>G: Textos del protocolo de crisis
  else Plática normal
    S->>R: R1 o R5 solo si la persona lo pide o lo confirma
    S->>G: Respuesta del guion
  end
  G-->>S: Respuesta revisada (lenguaje prohibido, promesas, dosis)
  S-->>A: Respuesta, modo crisis y banner
  Note over S: Al terminar el turno el texto se descarta
  P->>A: «Terminar plática»
  A->>S: POST /sesiones/{id}/terminar
  S->>R: R2 (patrón de días) con la etiqueta de la sesión
  S->>B: Sesion: fecha, duración, etiqueta, confianza, versión, experimental, regla (sin texto)
```

- **La IA conversa, las reglas deciden** (`docs/08`): el léxico de crisis es determinista y no depende del
  clasificador; la «posible crisis» del clasificador con IA (y el `[CRISIS]` de Cochi) sensibiliza el léxico y
  empieza las preguntas graduales (decisión del equipo, 24/11; graduales desde P19: «¿Se ha sentido mal…?», «Ya veo. Cuénteme más…» y, al tercer turno sensible, la pregunta directa). Solo si la plática ya estaba sensibilizada, una nueva
  sospecha de la IA sube a `alta` (decisión C, 26/11). La IA nunca dispara avisos, revocaciones ni contactos: la
  intención la decide el clasificador de palabras clave. Una retractación no cancela el aviso.
- **Sin consentimiento** vigente no se clasifica ni se guarda la sesión: queda un `EventoTecnico` con fecha y motivo.
  La única excepción es la R4, con el consentimiento `aviso_en_crisis`.
- **La R3** (días sin platicar) no sale de un turno: la revisa el reloj antes de responder sobre alertas y al
  adelantarlo (`servicios/reloj.py`).
- La API entrega **datos, no frases** (segundos restantes, señal, días, confianza); la app arma los textos con
  `copy/es-MX.ts`, donde corre la revisión de lenguaje prohibido. La excepción es la plática, que sale del guion.

## 3. Despliegue

- **Prototipo** (hoy): la API corre en un contenedor (`compose.yaml`) con SQLite; la app, en el navegador
  (`npx expo start --web`) o en Expo Go. Para compartir la demo se usó un túnel temporal hacia una copia aislada.
- **APK en la red local** (P17): la app instalada en un teléfono Android se conecta por Wi-Fi a la API y al servicio
  de voz de la computadora del equipo. La dirección se escribe en «Servidor» y se guarda en el teléfono (es lo único
  que guarda). Se compila en Windows con `tools/compilar_apk.sh`; guía en `docs/INSTALAR_APK.md`. Sigue siendo la
  demo: usuarios de prueba, HTTP sin cifrar y solo en una red de confianza.
- **Pruebas en pantalla**: perfil `e2e` de `compose.yaml` con una API aislada y Playwright en su imagen oficial
  (`./e2e/correr.sh`).
- **Producción propuesta**: ver `docs/06` §C.2 (API como PaaS en una región de México, PostgreSQL gestionado con
  cifrado en reposo, servicio de voz en una máquina con GPU propia (IaaS), Claude solo con contrato de cero
  retención). No se ha implementado.

## 4. Implementado / Simulado / Futuro

| Componente | Estado | Qué hay hoy | Evidencia |
|------------|--------|-------------|-----------|
| API TPS / CRM / MIS | **Implementado** | 46 endpoints con permisos por rol | `docs/API.md` (generado), `api/tests/` |
| Reglas R1–R5, 8 estados, plazos y escalamiento | **Implementado** | Jerarquía de contactos, «No puedo atender», Coordinación, cierre siempre por una persona | `api/app/domain/`, `test_reglas.py`, `test_estados.py`, `test_plazos.py` |
| Matriz de permisos (`docs/03`) | **Implementado** | Una función central `puede(...)` | `domain/permisos.py`, `test_permisos.py`, `test_casos_docs03.py` |
| Léxico de crisis (R4 en dos niveles) | **Implementado** | Determinista, cada turno, antes de clasificar | `domain/lexico_crisis.py`; evaluación 33/33 (`api/tests/eval/`) |
| Privacidad: el texto no se guarda | **Implementado** | Ni en BD, ni en registros, ni en respuestas, ni en errores | `test_privacidad.py`, `/verificar-privacidad` (P10) |
| App: persona mayor, familiar, Coordinación | **Implementado** | Las pantallas de `docs/04` §3 con textos de `es-MX.ts` | `app/src/screens/`, `app/__tests__/` |
| Accesibilidad | **Implementado** | Objetivos ≥ 56 dp, letra ≥ 18 pt para la persona mayor, alto contraste, contraste AA medido, estados con texto e ícono | `tema.test.ts`, `e2e/pruebas/accesibilidad.spec.ts`, `docs/REPORTE_CALIDAD.md` |
| Escenarios de la demo | **Implementado** | 1 a 10 por la API; 1 a 5 también en pantalla | `api/tests/test_escenarios.py`, `e2e/pruebas/escenarios.spec.ts` |
| Clasificador de señales | **Simulado** | Experimental y determinista (palabras clave con reglas de contexto), con etiqueta, confianza y versión | `domain/clasificador.py` (`ClasificadorPalabrasClave`) |
| Conversación de Cochi | **Simulado** | Guion fijo aprobado (`conversacion_guion.json`), con filtro de salida | `conversation/guion.py` (`GuionDemo`) |
| Plática por voz (P15) | **Implementado** | «Toque y hable» graba en memoria y termina al tocar o tras ⚙ 4.5 s de silencio; Whisper transcribe en nuestro servicio de voz y el texto entra al mismo turno. Cochi responde con Kokoro («dora» o «alex», a elegir en Ajustes). Si el servicio está apagado, la persona escribe o toca frases y Cochi usa la voz del aparato | `voz/`, `routers/sesiones.py` (`turno-voz`), `routers/voz.py`, `app/src/voz/`; `e2e/pruebas/voz.spec.ts`, `api/tests/eval/eval_voz.py` (33/33) |
| Autenticación | **Simulado** en la demo · **Implementado** en modo real (P21) | Demo: se elige un usuario de prueba (`X-Demo-User`). Modo real: un usuario por persona, PIN de 8 dígitos o correo y contraseña (solo hashes), sesión con token guardado cifrado en el teléfono, bloqueo escalonado, aviso de privacidad (borrador) | `routers/dependencias.py`, `servicios/cuentas.py`, `routers/cuentas.py`, `app/src/screens/cuentas/`, `tests/test_p21_cuentas.py` |
| Reloj | **Simulado** en la demo · **real** en modo real (P21) | Demo: empieza el lunes 23/11/2026 a las 9:00 y solo avanza desde el Panel. Modo real: la hora real y la revisión de plazos cada minuto | `domain/clock.py`, `main.py` (`tarea_del_modo_real`) |
| Correo de activación | **Simulado** | El enlace de un solo uso aparece en el Panel; no se envía ningún correo | `servicios/contactos.py` (`BUZON`) |
| Avisos al familiar | **Simulado** | Aparecen en su app al consultar; no hay notificaciones push | `AlertasFamiliar.tsx` |
| Llamadas (SOS, Llamar, Línea de la Vida) | **Simulado** | Abren el marcador del teléfono; la app no hace la llamada ni sabe qué pasa en ella | `BotonSOS.tsx`, `BotonCrisis.tsx` |
| Datos | **Simulado** | 100 % ficticios (teléfonos `+52 55 0000 0xxx`, correos `@ejemplo.com`) | `data/seed/seed.json` |
| IA para conversar y clasificar (P16) | **Implementado, apagado por omisión** | Con `COCHI_IA`, Cochi conversa con Claude Sonnet 5.5 en la plática libre y Claude Haiku 5.5 da la señal; las acciones y la crisis siguen con reglas y guion. Memoria de 6 turnos seudonimizados, respaldo al guion, tope de gasto, decisión C (#36) | `conversation/ia.py`, `conversation/sesiones.py`, `tests/test_conversacion_ia.py`, `tests/eval/eval_cochi_ia.py` |
| «Generar propuesta de ficha» | **Futuro** | Botón deshabilitado hasta resolver el hallazgo 4 | Panel de demo |
| Despliegue en la nube, PostgreSQL, cifrado en reposo | **Futuro** | Propuesta en `docs/06` §C.2 | — |
| Notificaciones push | **Futuro** | Fuera del alcance del prototipo | `docs/07` (fuera de alcance) |
| Correo real y avisos push | **Futuro** (P23) | En modo real el código de invitación se comparte a mano (WhatsApp, mensajes) | `docs/07` (P22) |
| App instalable en Android, red local (P17) | **Implementado** | APK de la demo (arm64) contra la computadora del equipo por Wi-Fi; dirección del servidor configurable sin recompilar. Probado en Android 16 el 26/11 | `tools/compilar_apk.sh`, `app/app.config.ts`, `screens/entrada/Servidor.tsx`, `docs/INSTALAR_APK.md` |
| App en las tiendas, firmada para producción | **Futuro** | Hoy el APK es de prueba y se instala a mano | `docs/06` §C.2 (producción propuesta) |
| Ubicación, SIPC-AM, DSS | **Futuro** | Fuera del alcance (`docs/07`) | — |

## 5. Decisiones de arquitectura

- **Dominio sin FastAPI**: las reglas, los estados y los permisos se prueban como funciones puras; los routers solo
  traducen HTTP. Cada regla y cada transición tiene prueba.
- **Reloj simulado** en lugar de la hora real: permite mostrar en minutos un escalamiento que tarda horas.
- **Autenticación simulada y declarada**: no hay contraseñas ni datos reales; la UI lo dice.
- **Textos en un solo archivo** (`es-MX.ts`) para revisar el lenguaje en un solo lugar; la API no arma frases.
- **El clasificador detrás de una interfaz** para cambiarlo por un LLM sin tocar las reglas, que no dependen de él.
- **Seudonimización antes de cualquier proveedor externo**: nombres y apodos se cambian por fichas y la tabla de
  equivalencias solo vive en memoria durante el turno.

# CLAUDE.md — Corazón Chilango (antes AdultCare)

Este archivo es la memoria del proyecto para Claude Code. Léelo completo antes de cualquier tarea.

## 1. Qué estamos construyendo

Un **prototipo demostrable con datos ficticios** de una app de acompañamiento por voz para personas
mayores que viven solas (piloto: alcaldía Coyoacán, CDMX). La persona mayor platica con un asistente;
el sistema guarda **solo** una señal emocional no clínica con su nivel de confianza; un familiar que
ella autorizó ve una tendencia semanal y da seguimiento a alertas con plazos, escalamiento y cierre
registrado.

El objetivo de esta etapa (retroalimentación docente) es demostrar **una conversación completa desde
el saludo hasta el cierre de la alerta o de la sesión**, coherente con el documento de diseño
(proceso, diccionario de datos, matriz de permisos). No es un producto en producción.

Fuente de verdad, en este orden:
1. `docs/01_proceso_y_reglas.md` — proceso, reglas de alerta, estados, plazos.
2. `docs/02_diccionario_datos.md` — qué dato existe, dónde se guarda, quién lo ve.
3. `docs/03_roles_y_permisos.md` — matriz de permisos.
4. `docs/04_pantallas_y_lenguaje.md` — pantallas, textos aprobados y lenguaje prohibido.
5. `docs/05_guion_demo.md` — escenarios que la demo debe reproducir de punta a punta.
6. `docs/08_conversacion_e_ia.md` — arquitectura de conversación, reglas de contexto y **protocolo de crisis**.
7. `docs/09_contactos_y_ficha.md` — flujo de contactos (casos A–E), alta con correo y ficha de conversación.
8. `docs/CAMBIOS_v2.md` — índice de decisiones D1–D16, cómo se integraron con las del 18/11 y fases afectadas.
9. `docs/referencias/` — documentos originales del equipo (solo consulta).

Si el código y estos documentos no coinciden, **detente y pregunta**; no inventes reglas.

## 2. Arquitectura (monorepo)

```
corazon-chilango/
├── api/        FastAPI + SQLModel + SQLite   → TPS, CRM y MIS como módulos
├── app/        Expo (React Native) + TypeScript, con soporte web para la demo
├── data/seed/  datos ficticios en JSON (fechas relativas con "hace_dias")
├── voz/        servicio de voz (P15): Whisper para la plática por voz; el audio solo vive en memoria
├── modelos/    modelos descargados (Whisper), fuera de git
├── docs/       especificación funcional (fuente de verdad)
├── prompts/    prompts por fase para Claude Code
├── tools/      scripts de verificación (lenguaje prohibido)
└── _legacy_adultcare/  código previo de AdultCare (solo lectura: reutilizar, no modificar)
```

- **api/**: `app/domain/` contiene lógica pura sin FastAPI (reglas, máquina de estados, plazos,
  clasificador, léxico de crisis) y se prueba con pytest. `app/routers/` solo traduce HTTP ↔ dominio.
- **TPS** = sesiones, alertas, acciones, eventos (con fecha, responsable y estado).
  **CRM** = personas, familiares, vínculos, consentimientos. **MIS** = cálculos de tendencia y
  pendientes (no guarda, calcula desde TPS y CRM).
- **Reloj simulado**: toda la lógica de tiempo usa `domain/clock.py` (nunca `datetime.now()` directo)
  para poder adelantar horas en la demo y mostrar vencimientos y escalamientos. Única excepción (P18): las cifras de
  uso de la IA se fechan con la hora real (`clock.ahora_real()`), porque el gasto ocurre en tiempo real; igual los
  bloqueos y códigos de las cuentas (P21, P23) y el acceso a Firebase (P23).
- **Autenticación simulada**: el usuario se elige de una lista sembrada; la API recibe
  `X-Demo-User: <id>`. Está declarado como simulado en la UI. El rol **Administración** (P18) entra con contraseña
  (temporal en esta etapa): en `api/.env` va solo su hash (`ADMIN_CLAVE_HASH`); la contraseña no se escribe en docs.
- **Modo real (P21)**: con `MODO=real` no hay usuarios de prueba, Panel de demo ni semilla, y el reloj es la hora real
  con revisión de plazos cada minuto. Un usuario por persona: la persona mayor entra con su teléfono y un PIN de 8
  dígitos; familiares y Coordinación con correo y contraseña; en la base solo hashes. Registro por la persona o por un
  cuidador, que no ve nada hasta que ella confirma (`docs/01` §9). Se prueba solo con datos ficticios; la IA funciona igual
  que en la demo (sin bloqueo en P21). `MODO=demo` (por omisión) sigue igual.
- **Avisos push y correo (P23)**: con `FIREBASE_CREDENCIALES` y `SMTP_*` en `api/.env` (guía
  `docs/CONFIGURAR_AVISOS_Y_CORREO.md`; claves solo en `api/.env` y `api/secretos/`). Toda transición de una alerta pasa
  por `repositorio.guardar_eventos`, que apunta el aviso push de quien la acaba de recibir (`domain/avisos.py`); sale al
  confirmar, en segundo plano. Textos fijos y sin nombres en `data/seed/textos_avisos.json`. Las pruebas usan falsos y
  nunca mandan nada; el buzón de pruebas es Mailpit (`--profile correo`).
- **Voz (P15)**: la persona toca «Toque y hable» y habla; la grabación termina al tocar de nuevo o tras ⚙ 4.5 s
  de silencio. La app manda el audio a nuestro **servicio de voz** (Whisper large-v3-turbo, código abierto, con
  GPU), que lo convierte en texto en memoria y lo descarta; ese texto entra al mismo turno. Cochi responde con voz
  generada en el mismo servicio (Kokoro-82M, en el procesador; voz de mujer «dora» o de hombre «alex», a elegir en
  Ajustes). Ningún audio se guarda ni sale a servicios de otras empresas (`docs/08` §8). Escribir o tocar frases
  sigue disponible.
- **Clasificador experimental simulado**: determinista por palabras clave, devuelve etiqueta +
  confianza (baja/media/alta) + versión. Detrás de una interfaz para cambiarlo por un LLM después.
- **IA (P16)**: con la IA prendida, Cochi conversa con Claude Sonnet 5.5 y el clasificador usa Claude Haiku 5.5.
  Cochi recibe los últimos ⚙ 6 turnos seudonimizados de la plática en curso, solo en memoria. Si la IA falla, contesta
  el guion (`docs/08` §2). La clave vive solo en `api/.env`. Desde P18 los dos interruptores se cambian en la pantalla
  de administración, se guardan en la base y valen para todos desde la siguiente plática (sin cambios, vale
  `COCHI_IA`, apagado por omisión); la persona ve un aviso en la plática cuando Cochi usa IA, y las cifras de uso
  (solo números) quedan en la base.

## 3. Reglas no negociables

1. **Privacidad**: el texto y el audio de la conversación son temporales. Nunca se persiste en BD, logs, archivos
   ni respuestas de la API del familiar. Solo se guarda: fecha, duración, consentimiento aplicado,
   etiqueta, confianza, subseñales, señal de apertura y de cierre, si hubo malestar físico (sí/no), versión
   del clasificador y marca "experimental". Hay una prueba que lo verifica.
2. **Sin consentimiento vigente** → el asistente solo platica: no clasifica, no guarda, no crea
   alertas, no toca la tendencia; registra un evento técnico mínimo (fecha y motivo) y ofrece renovar.
   Única excepción: R4 con el consentimiento `aviso_en_crisis` vigente (`docs/01` §1).
3. **Una etiqueta suelta nunca crea una alerta.** Confianza baja = "inconcluso", no suma a reglas.
4. **El sistema nunca marca una alerta como Atendida por sí mismo.** Solo una persona la cierra,
   con motivo, y queda registrado quién y cuándo.
5. **La regla "dice algo que preocupa" (R4) NO depende del clasificador**: usa el léxico determinista
   con patrones de `data/seed/lexico_crisis.json`, en cada turno, antes de clasificar. Dos niveles: `alta`
   (nivel 3) e `inminente` (nivel 4). El clasificador (o un LLM) nunca anula el nivel: su «posible crisis»
   sensibiliza el léxico el resto de la plática y activa la pregunta directa (decisión del equipo, 24/11). La
   marca `[CRISIS]` de Cochi con IA recibe el mismo trato (25/11). Única forma en que la IA sube el nivel (decisión
   C, 26/11, #36): si la plática ya estaba sensibilizada, una nueva «posible crisis» o `[CRISIS]` sube a `alta`
   (nunca a `inminente`).
   Una retractación no cancela el aviso.
5b. **La IA conversa, las reglas deciden** (`docs/08`). En modo crisis Cochi usa solo textos de
   `conversacion_guion.json → crisis`; nunca pregunta por métodos, nunca da información sobre métodos,
   invita a la persona a **cambiar de lugar** (no a manipular objetos), no cierra la sesión y menciona la
   Línea de la Vida máximo 2 veces (el botón de crisis queda fijo). **La app nunca marca sola al 911.**
5c. **Nada se hace a nombre de la persona sin que ella lo pida o lo confirme**: R1 y R5 solo por petición
   suya (Cochi confirma, nunca ofrece avisar por iniciativa propia), recordatorios, permisos de contactos
   nuevos y rasgos de la ficha con su confirmación. R2 y R3 avisan por el consentimiento `compartir_familiar`
   (banner discreto); R4 por `aviso_en_crisis`, consentido en la configuración inicial.
6. **SOS** abre el marcador del teléfono con 911. AdultCare/Corazón Chilango no lo monitorea y lo dice.
7. **Lenguaje**: nada de semáforos, puntajes, escalas 1–10, porcentajes de "positividad",
   "riesgo", "ansiedad", "apatía", "biomarcadores", "diagnóstico" (salvo en la leyenda fija).
   Lista completa en `tools/lenguaje_prohibido.json`. Todo texto visible vive en
   `app/src/copy/es-MX.ts`; no escribas textos sueltos en componentes.
8. **Leyenda fija** en toda vista del familiar que muestre señales:
   "Resultado experimental. No es un diagnóstico."
9. **Accesibilidad**: estados con texto + ícono (nunca solo color), objetivos táctiles ≥ 56 dp,
   texto base ≥ 18 pt en modo persona mayor, contraste AA. Trato de "usted" a la persona mayor, salvo que
   ella confirme "tú" en su ficha de conversación (`docs/09` §3).
10. **Datos ficticios** siempre: nombres de personaje, sin fotos reales. Teléfonos de 10 dígitos sin «+52»; la
   semilla y las pruebas usan `55 0000 00xx` y correos `@ejemplo.com`. Excepción (decisiones del usuario del 28/11:
   P22 teléfonos, P23 correos): la app acepta cualquier celular de 10 dígitos y cualquier correo para probar con los
   propios del equipo, **nunca** con los de una persona que no lo sepa.
11. **Nombre de la app** en una sola constante (`APP_NAME`) — hoy "Corazón Chilango". El asistente se llama
    **Cochi** (`ASSISTANT_NAME`). Coordinación se muestra como **"Coordinación CC"** (`COORDINACION_NAME`, 29/11).

## 4. Estados válidos de una alerta

`Nueva` · `Notificada` · `En revisión` · `Atendida` · `Descartada` · `Sin respuesta` ·
`Pendiente de seguimiento humano` · `Cerrada por revocación`

Transiciones exactas en `docs/01_proceso_y_reglas.md`. No agregues estados.

## 5. Comandos

```bash
# API con Docker (desde la raíz) — opción probada en WSL, no requiere Python local
docker compose up api                       # http://localhost:8000/docs
docker compose run --rm api pytest -q
docker compose run --rm -T api python -m scripts.generar_api_md > docs/API.md   # regenerar docs/API.md

# Servicio de voz (P15) — con GPU NVIDIA agregar `-f compose.yaml -f compose.gpu.yaml`
docker compose run --rm voz python -m app.descargar   # una vez: el modelo (1.6 GB) a modelos/
docker compose -f compose.yaml -f compose.gpu.yaml up voz   # http://localhost:8100/salud
docker compose run --rm voz pytest -q

# API con venv (desde api/), si hay python3-venv o uv
python3 -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
pytest -q

# App (desde app/)
npm install
npx expo start --web        # demo en navegador
npx expo start              # Expo Go en el teléfono (usar IP LAN en EXPO_PUBLIC_API_URL)
npx expo install <paquete>  # agregar dependencias (versiones compatibles con el SDK)
npx tsc --noEmit && npx expo-doctor

# Verificación de lenguaje (desde la raíz)
python3 tools/check_lenguaje.py app/src
```

## 6. Forma de trabajar

- Antes de codificar una fase: lee los docs que el prompt indique y presenta un **plan corto**
  (archivos a crear/modificar, pruebas, riesgos). Espera aprobación si el prompt lo pide.
- Lógica de dominio con **pruebas primero** (pytest). Cada regla y cada transición tiene prueba.
- Cambios pequeños y verificables; un commit por paso lógico, mensajes en español
  (`feat(api): regla de patrón 3 de 5`).
- Al cerrar una fase: corre pruebas y `tools/check_lenguaje.py`, agrega una entrada en
  `docs/BITACORA.md` (qué se hizo, decisiones, pendientes, uso de IA).
- Si una decisión no está en los docs, anótala en `docs/BITACORA.md` como "Decisión pendiente" y
  pregunta; no la resuelvas en silencio.
- Responde y comenta en español. Nombres de código en inglés o español, pero consistente por módulo
  (dominio en español: `alerta`, `consentimiento`, `sesion`).

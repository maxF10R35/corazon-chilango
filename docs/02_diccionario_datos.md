# 02 · Diccionario de datos y trazabilidad dato → pantalla

Regla docente: *si una pantalla muestra un dato, el diccionario explica de dónde proviene*.
Si un elemento de pantalla no tiene fila aquí, **no se muestra**.

## 1. Entidades (modelo para `api/app/models/`)

### CRM
| Entidad | Campos | Notas |
|---------|--------|-------|
| `Persona` | id (`P-0012`), alias, nombre_pila, edad (nullable desde P21: el registro no la pide), alcaldia (en el registro, `Coyoacán`), telefono (10 dígitos, `5512345678`; desde P22 cualquier celular, CLAUDE.md regla 10), pausa_hasta (nullable), activa, contacto_dificil_tipo (`familiar`/`coordinacion`, nullable), contacto_dificil_id (nullable), domicilio_emergencia (texto ficticio, nullable) | ID seudónimo; nunca se envía nombre al proveedor de voz ni a un proveedor de IA (nombres y apodos se cambian por fichas, `08` §2). La voz de Cochi se genera en nuestro servicio de voz con un modelo abierto (P15), nunca con servicios de voz de otras empresas; si el servicio no responde, se usa una voz del propio aparato (ni las «de red» del navegador ni las `network` de Android), y si tampoco hay una en español, Cochi solo escribe (P10). `domicilio_emergencia` solo con consentimiento `domicilio_emergencia` y solo lo ve Coordinación en R4 inminente |
| `Familiar` | id (`F-ANA` en la semilla; los nuevos, desde P24, `F-` y 8 caracteres al azar, sin el nombre), nombre_pila, telefono (10 dígitos, **único**), **correo** (ficticio `@ejemplo.com`) | **El contacto** (pieza 3 del docente, P24): existe una sola vez, identificado por su teléfono; lo que depende de cada persona (parentesco, apodos, nombre con que lo dio de alta) vive en el vínculo. Si una base trae teléfonos repetidos, la API lo reporta al arrancar y no los fusiona. El teléfono lo cambia el propio familiar, o el principal mientras el contacto no tenga cuenta (#74). Desde P22 el teléfono se escribe y se guarda con 10 dígitos, sin «+52» (`5512345678`), y se acepta cualquier celular; se muestra como «55 1234 5678» y se marca así (#57). Las bases anteriores se convierten al arrancar |
| `Vinculo` | persona_id, familiar_id, parentesco, orden (1, 2, 3…; nulo mientras no esté autorizado), estado (`solicitud_pendiente`/`invitado`/`aceptado`/`autorizado`/`revocado`), alta_por (`persona`/`familiar_principal`/`cuidador`), confirmacion_verbal_en (nullable), fecha_estado, **apodos** (lista, P24), **nombre_dado** (nullable, P24) | Jerarquía: `orden` único por persona; 1 = principal. Flujo v2: `invitado` (se le envió el enlace) → `aceptado` (activó su cuenta, **sin acceso**) → `autorizado` (la persona lo confirmó por voz; **solo `autorizado` recibe datos** y entra a la jerarquía, al final). Si el familiar pidió acceso (`solicitud_pendiente`) y la persona lo aprueba, pasa a `autorizado`. `parentesco` y `apodos` sirven para resolver "dile al Chava" (`09` §1). **P24**: apodos (lista) y nombre_dado (el nombre que escribió quien lo agregó) son de cada vínculo: la persona lo ve con ese nombre mientras el contacto no acepta, y Cochi lo reconoce por sus apodos y por ese nombre, no por los de otra persona. Si el contacto ya tenía cuenta, el vínculo `invitado` lo acepta él en su app (#73) |
| `TokenActivacion` | id, familiar_id, persona_id (P24: el vínculo que activa; nulo en los de antes), hash_token, expira_en, usado_en | Un solo uso, ⚙ 72 h. Nunca se guarda el token en claro. Con un contacto que ya tiene cuenta, el código se usa con su contraseña de siempre |
| `Consentimiento` | id, persona_id, tipo (`compartir_familiar`, `medicamentos`, `ubicacion`, `escalamiento_coordinacion`, `aviso_en_crisis`, `domicilio_emergencia`), vigente, otorgado_en, vence_en, revocado_en | Historial: cada cambio es una fila nueva. `vigente` se calcula con el reloj (otorgado, no revocado y `vence_en` posterior). Un "no" en la configuración inicial queda como fila sin otorgar y sin fechas (P06); mientras la persona no tenga ninguna fila, su configuración inicial está pendiente |
| `RasgoFicha` | id, persona_id, campo (`nombre_preferido/trato/estilo/diccionario_personal/temas_que_alegran/temas_sensibles/habitual/preferencias`), valor, origen (`formulario/ia_primera_sesion/ia_semanal/familiar`), estado (`propuesto/editado/confirmado/rechazado`), editado_por, confirmado_en | Solo `confirmado` llega a Cochi. `valor` es una frase aprobada, nunca un fragmento literal de la plática. `formulario` = configuración inicial o "Agregar algo" de la persona (P20); `familiar` = editado o propuesto por el principal |
| `Coordinador` | id (`C-COY01`), nombre, horario_cobertura (`"lun-vie 09:00-18:00; sáb 10:00-15:00"`: un día que no aparece no tiene servicio) | Rol "seguimiento humano" del piloto. `GET /coordinacion` da el horario y si el reloj simulado está dentro (`06` §A) |

### TPS
| Entidad | Campos | Notas |
|---------|--------|-------|
| `Sesion` | id, persona_id, inicio, fin, duracion_seg, consentimiento_aplicado (bool), etiqueta, confianza (`baja/media/alta`), subsenales (lista), senal_apertura, senal_cierre, hubo_malestar_fisico (bool), version_clasificador, experimental=true, corregida_por_persona (bool), regla_alerta (`0`/`R1`/`R2`/`R4`/`R5`), alerta_id (nullable) | **Sin texto**. Una fila por plática. Con confianza `baja` se guarda la etiqueta y se muestra "inconcluso". `regla_alerta` = `0` si la sesión no aportó a ninguna alerta; si no, la regla que cumplió (evidencia). R3 no tiene sesión de origen. `hubo_malestar_fisico` solo para la línea base (conteo de días), sin detalle. Si no hubo consentimiento no se crea Sesion, solo `EventoTecnico` |
| `EventoTecnico` | id, persona_id, fecha, tipo (`sesion_sin_consentimiento`, `solicitud_acceso`, `historial_borrado`, `telefono_de_contacto`), motivo | Mínimo. `historial_borrado` solo guarda la fecha (R3 cuenta desde ahí). `telefono_de_contacto` (P24): un contacto de su lista cambió de teléfono, quién y cuándo, sin los números |
| `Alerta` | id, persona_id, regla (`R1..R5`, la que la creó), nivel (`1/2/3/4`; R5 no usa nivel de bienestar), familiar_objetivo_id (primera persona cuando no es el orden 1 — R1: familiar nombrado; R4 alta: contacto para momentos difíciles, familiar o Coordinación; R5: a quién se pide; nullable), notificados_adicionales (lista de familiares que la recibieron fuera de turno: R1 nombrando a alguien con la alerta ya abierta), avisados_push (P23: familiares y Coordinación que ya recibieron su aviso push de esta alerta, para no repetirlo), estado, responsable_tipo (`familiar/coordinacion`), responsable_id, posicion_cadena (0, 1, 2…), inicio_responsable, creada_en, cerrada_en, cerrada_por, motivo_cierre | Una sola alerta de bienestar (R1–R4) abierta por persona; el nivel solo sube. R5 va aparte. El plazo se calcula (`01` §6), no se guarda |
| `EventoAlerta` | id, alerta_id, de_estado, a_estado, fecha, actor_id, motivo | Bitácora no borrable. También registra reasignaciones, subidas de nivel y avisos simultáneos de R4 inminente (`de_estado = a_estado`) |
| `AccionFamiliar` | id, alerta_id, actor_id, tipo (`llame/visite/descarte/no_puedo_atender/intento_contacto/solicito_apoyo/agregue_contacto/llamo_911`), nota, fecha | No editable; se pueden agregar notas. También la registra Coordinación. `intento_contacto` no cambia el estado. `llamo_911` solo Coordinación |
| `Medicamento` | id, persona_id, nombre, hora, activo, estado (`activo`/`propuesto`/`rechazado`/`retirado`), propuesto_por (familiar_id, nullable), fecha_estado | Sin dosis. Solo recordatorio. La persona lo agrega, cambia la hora o lo quita; el familiar principal con el permiso `medicamentos` lo **propone** y solo queda activo cuando la persona lo confirma (regla 5c). Cada hora es un medicamento aparte. P19: las columnas nuevas se agregan al arrancar, sin borrar datos |
| `TomaMedicamento` | id, medicamento_id, fecha, confirmada (bool) | La persona confirma |

### Administración (P18)
| Entidad | Campos | Notas |
|---------|--------|-------|
| `AjusteSistema` | id, clave (`cochi_ia`/`clasificador_ia`), valor (bool), fecha (hora real), actor_id | Interruptores para todos. Solo se agregan filas: el valor vigente es la última de cada clave; sin ninguna, vale `COCHI_IA` de `api/.env`. Cada fila es también el registro del cambio (quién y cuándo). Una plática usa el valor que había al empezar |
| `ContadorDiario` | id, dia (fecha real, CDMX), categoria (`turno`/`llamada`/`tokens`/`usd`/`respaldo`/`marca`/`segundos`), clave (p. ej. `ia`/`guion`, el modelo, el motivo), cantidad (entero), suma (real), maximo (real) | **Solo números, nunca texto.** Una fila por día, categoría y clave. El tope de gasto (⚙ `IA_TOPE_USD`, `api/.env`) se compara con la suma de `usd` de toda la tabla |

La contraseña de Administración no se guarda en la base: en `api/.env` va solo su hash (`ADMIN_CLAVE_HASH`). La
sesión de administración y la cuenta de intentos fallidos viven en la memoria de la API.

### Cuentas (P21, solo en `MODO=real`)
| Entidad | Campos | Notas |
|---------|--------|-------|
| `Cuenta` | id, usuario_id (`P-…`, `F-…` o `C-…`), tipo (`persona_mayor`/`familiar`/`coordinacion`), identificador (persona: su teléfono `5500000441`; los demás: su correo), hash_credencial (PIN de 8 dígitos o contraseña, con scrypt), creada_en, creada_por (usuario que hizo el registro), correo_recuperacion (persona registrada por un cuidador: el correo de él; nullable), intentos_fallidos, bloqueada_hasta (nullable), pin_cambiado_por (familiar_id, o `codigo_por_correo` si se puso con «Olvidé mi PIN» (P23); nullable), pin_cambiado_en (nullable), pin_cambio_avisado (bool) | Un usuario por persona (`01` §9). **Nunca se guarda el PIN ni la contraseña en claro**. Administración sigue con su hash en `api/.env` (P18). Si el principal cambia el PIN, Cochi lo dice en la siguiente plática y se marca `pin_cambio_avisado` |
| `SesionApp` | id, cuenta_id, hash_token, creada_en, ultimo_uso, revocada_en (nullable) | La app guarda el token en el almacenamiento cifrado del teléfono (`expo-secure-store`); la base, solo su hash. Sin vencimiento: dura hasta «Cerrar sesión» o hasta que se revoca |
| `AceptacionAviso` | id, usuario_id, version (p. ej. `2026-11-28-borrador`), fecha | Una fila por versión aceptada. Sin aceptar la versión vigente no se entra 🔎 |
| `AparatoAviso` | id, cuenta_id, sesion_id (la sesión de la app en ese teléfono), token (el identificador del teléfono que da Firebase), registrado_en | P23: a qué teléfonos mandar avisos push. Solo familiares y Coordinación (la persona mayor no). Se borra al cerrar sesión o si Firebase dice que ya no vale; el mismo teléfono con otra cuenta cambia de dueño; ⚙ 5 por cuenta. No es un secreto ni lleva datos de la persona |
| `CodigoRecuperacion` | id, cuenta_id, hash_codigo, expira_en, usado_en (nullable), intentos | P23, «Olvidé mi PIN»: 8 dígitos, un solo uso, ⚙ 30 min, ⚙ 3 intentos, ⚙ 3 códigos por hora; pedir otro anula el anterior. Nunca se guarda el código en claro (scrypt) |

### MIS (calculado, no se guarda)
- `tendencia_semanal(persona, desde)` → por día: señal del día + confianza del día (moda, `01` §2); resumen
  "señales de X en N de 7 días" con la confianza por moda de esos días (empate → la menor). Las filas por día que ve
  el familiar **no** muestran la confianza; solo el resumen semanal.
- `continuidad(persona)` → días con al menos una plática en los últimos 7 ("5 de 7").
- `pendientes(familiar)` → alertas abiertas donde es responsable.
- `linea_base(persona)` → con ⚙ 14 días o más con plática: días de cada señal en los últimos 7 contra el promedio
  semanal de los días anteriores; se reporta "más" o "menos" si la diferencia es de 1 día o más (`09` §4). Antes de
  los 14 días: "Aún conociendo su forma de platicar". (Fórmula aprobada por el equipo en P05.)
- `senales_por_dia(persona, dias)` (P19) → la señal del día de los últimos 14 o 28 días (o "sin plática"), para la
  gráfica; la confianza sigue solo en el resumen semanal.
- `continuidad_semanal(persona, semanas)` (P19) → días con plática de cada una de las últimas 2 o 4 semanas.
- `indicadores(coordinación)` (P24, pieza 4 del docente, #75) → en los últimos ⚙ 28 días, por nivel y por semana, de
  las personas que hoy tienen el permiso de aviso a esa Coordinación y solo alertas de bienestar (R1–R4):
  **atendidas en plazo** (de las cerradas como Atendida o Descartada, las Atendidas antes de vencer el plazo de quien
  la tenía), **tiempo medio de cierre** (minutos de creada a cerrada) y **alertas que llegan a Coordinación** (de las
  creadas, las que pasaron por «Pendiente de seguimiento humano», según EventoAlerta). Con menos de ⚙ 5 alertas en una
  celda, la cifra va vacía. Sin nombres ni ids.
- `eventos(persona, dias)` (P19) → línea de tiempo calculada desde Sesion (fecha y señal), EventoAlerta y
  AccionFamiliar (quién atendió, sin notas), Consentimiento (otorgó o retiró), Vinculo (contacto autorizado) y, con
  el permiso `medicamentos`, TomaMedicamento. Nunca texto de pláticas ni notas libres.
- `evolucion_sesion` → de las sesiones de los últimos 7 días que **empezaron** con una señal difícil (tristeza, soledad,
  inquietud, enojo), cuántas **terminaron** con tranquilidad, alegría o nostalgia ("la plática le ayudó en N de M").

Las sesiones que la persona marcó **"No era así"** (`corregida_por_persona`) no cuentan en la tendencia, la
continuidad, la línea base, la evolución ni en R2 (decisión del asesor en P05: si la persona dice que no se sentía
así, esa señal no debe sumar).

La API entrega **datos, no frases**: segundos restantes, señal, días, confianza. Las frases ("vence en 5 h",
"Señales de tristeza en 3 de 7 días · confianza media") las arma la app con `app/src/copy/es-MX.ts`, donde corre la
revisión de lenguaje prohibido (regla 7 de CLAUDE.md; decisión del equipo en P05).

### Nunca se guarda
Texto o audio de la conversación · ubicación · nombres de terceros mencionados en la charla (salvo para resolver un
familiar ya registrado, en memoria; y la única excepción aprobada el 19/11: el nombre o apodo que la persona confirmó
en una R5, guardado solo en el motivo de esa alerta para que lo agreguen) · resúmenes libres generados por IA · detalle de dolores o síntomas
(`malestar_fisico` es solo un tema de respuesta) · rasgos de personalidad inferidos sin confirmar · cualquier detalle
del protocolo de crisis más allá de nivel, hora y avisos enviados.

Con la IA prendida (P16), los últimos ⚙ 6 turnos de la plática en curso viven solo en la memoria de la API, con
nombres y apodos cambiados por fichas, para que Cochi tenga contexto; se borran al terminar o al purgar la plática.
A Anthropic (Claude) sale solo ese texto seudonimizado: nunca el ID real, el nombre, el teléfono ni pláticas
anteriores (`08` §2). Antes de enviarlo, también se cambian por fichas los correos, los teléfonos y las direcciones
sencillas que la persona diga (`[CORREO]`, `[TELEFONO]`, `[DIRECCION]`; `ocultar_datos`, auditoría de P16). Sin un contrato de cero retención con Anthropic, solo se usan datos
ficticios.

## 2. Trazabilidad pantalla → dato

| Pantalla | Elemento visible | Dato / origen | Quién lo ve |
|----------|------------------|---------------|-------------|
| A · Operación | "¡Hola, Carmen!" | RasgoFicha `nombre_preferido` confirmado; si no hay, Persona.nombre_pila | Persona mayor |
| A | Permisos activos (chips) | Consentimiento vigente por tipo | Persona mayor |
| A | Próximo recordatorio "19:30 · Calcio" | Medicamento.nombre + hora | Persona mayor (familiar solo con permiso `medicamentos`) |
| A | Botón "Dejar de compartir" | Acción → revoca `compartir_familiar` | Persona mayor |
| Configuración inicial / Ajustes → Permisos | Un interruptor por permiso, contacto para momentos difíciles, domicilio de emergencia | Consentimiento (una fila por respuesta), Persona.contacto_dificil_*, Persona.domicilio_emergencia | Persona mayor |
| Configuración inicial | "¿Cómo le gusta que le llame?", trato, temas que le alegran | RasgoFicha (`origen` formulario, `confirmado`) | Persona mayor; familiar principal en la ficha |
| Así me gusta platicar · Agregar algo (P20) | El rasgo que escribe la persona | RasgoFicha (`origen` formulario, `confirmado`) | Persona mayor; familiar principal en la ficha |
| Ficha (familiar) · Proponer algo (P20) | El rasgo que propone el principal, "Por confirmar" | RasgoFicha (`origen` familiar, `propuesto`) | Persona mayor (para confirmarlo); familiar principal |
| A | Botón SOS | No usa datos; abre `tel:911` | Persona mayor |
| Conversación | Burbujas de texto | Texto temporal en memoria de la app; se borra al cerrar | Solo la persona, durante la sesión |
| A / cierre de plática | Banner discreto "Le avisamos a Ana…" | Alerta creada o con nivel subido (R1, R2) + primera persona de la cadena | Persona mayor |
| Conversación | Confirmación de R1 "Listo, le aviso a Salvador que le llame" | Alerta R1 + Familiar resuelto (`09` §1) | Persona mayor |
| Conversación (crisis) | Botón "Hablar con alguien ahora" (ancho completo, pulso lento) | Nivel R4 de la sesión (en memoria) + constante de copy | Persona mayor |
| Conversación (crisis) | "Ya avisé a {contacto}" | Alerta R4 + Persona.contacto_dificil | Persona mayor |
| B · Seguimiento | Fila de alerta: fecha, motivo, nivel (en lenguaje simple), estado, responsable, tiempo restante | Alerta + EventoAlerta + reloj | Familiares de la cadena que ya la recibieron |
| B | Botones Llamé / Visité / Descarté / No puedo atender + nota | Crea AccionFamiliar y transición (salvo "No puedo atender" de quien no la tiene asignada: solo la acción, #69) | Quien la tiene asignada y quienes la recibieron (por vencimiento, «avísele a…» o R4 inminente) |
| B | "Se avisó a Marco el 23 nov, 15:00." | EventoAlerta (→ Sin respuesta) + Vinculo `orden` siguiente | Familiares de la cadena (la persona no tiene pantalla de alertas: ve el banner) |
| C · Decisión | Una fila por día con la señal del día (ícono y palabra, sin confianza) | MIS.tendencia_semanal desde Sesion | Familiar `orden` 1 |
| C | Resumen "Señales de tristeza en 3 de 7 días · confianza media" | MIS.tendencia_semanal (moda) | Familiar `orden` 1 |
| C | Leyenda fija "Resultado experimental. No es un diagnóstico." | Constante de copy | Familiar |
| C | "Días con plática: 5 de 7" | MIS.continuidad | Familiar `orden` 1 (la persona puede consultarlo por la API; no tiene pantalla) |
| C | "Última plática: {día}" (en lugar de "Monitoreando" o "Activa hace 20 min") | MIS.tendencia_semanal (último día con plática) | Familiar `orden` 1 |
| C | "Alertas pendientes: 1" | MIS.pendientes | Familiar |
| C | Botones "Llamar a {nombre}" / "Solicitar apoyo humano" | Persona.telefono (ficticio, solo al principal con permiso vigente) / AccionFamiliar (`solicito_apoyo`) | Familiar `orden` 1 |
| B · Seguimiento | Alerta R4: "Conviene que hoy le llame" + nivel en lenguaje simple + guía breve de cómo abordar | Alerta.nivel + copy | Familiares avisados |
| B · Seguimiento | Historial de la alerta: quién hizo qué y cuándo | EventoAlerta + AccionFamiliar (fecha, `actor_tipo`, `actor_nombre`; la app no muestra IDs ni motivos internos) | Familiares que la recibieron, Coordinación en Pendiente |
| B · Seguimiento | Alerta R5: "Frank pidió agregar a Salvador" + botón "Agregar contacto" | Alerta R5 + familiar_objetivo | Familiar a quien se pidió (o el siguiente si escaló) |
| Contactos | Lista en orden de jerarquía y su estado (sin teléfonos) | Vinculo (`orden`, `estado`, parentesco) + Familiar.nombre_pila | Familiar principal |
| Alta de contacto | Formulario: nombre, parentesco, teléfono, correo, apodos | Familiar (solo si su teléfono es nuevo, P24) + Vinculo `invitado` con apodos y nombre_dado + TokenActivacion | Familiar principal |
| Ficha de conversación | Rasgos propuestos/confirmados con Editar; Descartar solo lo propuesto | RasgoFicha (`descartar` → `rechazado`, con `editado_por`) | Familiar principal (editar/descartar), persona (ver/borrar) |
| Ajustes (persona) | "Así me gusta platicar" (rasgos confirmados) | RasgoFicha `confirmado` | Persona mayor |
| C · Decisión | "La plática le ayudó en 4 de 6 sesiones" | MIS.evolucion_sesion | Familiar `orden` 1 |
| C · Decisión | "Comparado con su semana habitual: menos días con tranquilidad" | MIS.linea_base | Familiar `orden` 1 |
| Coordinación (inminente) | Domicilio de emergencia + botón "Registré llamada al 911" | Persona.domicilio_emergencia (con consentimiento) + AccionFamiliar `llamo_911` | Coordinación, solo en R4 inminente abierta |
| B / C | Aviso "{nombre} dejó de compartir el {fecha}" (y nada más, salvo una R4 abierta que haya recibido) | Consentimiento `compartir_familiar`.revocado_en | Familiares |
| B / C | Aviso de permiso vencido con instrucciones (y nada más) | Consentimiento `compartir_familiar`.vence_en | Familiares |
| Coordinación | Lista de pendientes: ID seudónimo, nombre de pila, teléfono, nivel, regla, fechas, intentos | Alerta en `Pendiente de seguimiento humano` + consentimiento `escalamiento_coordinacion`. El teléfono **solo** se ve en este estado | Coordinación |
| Ajustes | Historial "Mis señales" con opción "No era así" | Sesion.etiqueta/confianza → `corregida_por_persona` | Persona mayor |
| Mi familia | Solicitudes de acceso ("Roberto (sobrino) pidió ver su resumen.") con Aprobar/Rechazar | Vinculo `solicitud_pendiente` + EventoTecnico `solicitud_acceso` | Persona mayor |
| A | "¿Qué desea hacer hoy?" y estado (Lista para escucharle / Escribiendo / Pensando) | No usa datos: estado de la pantalla | Persona mayor |
| A | "Ya me la tomé" | TomaMedicamento (fecha, confirmada) | Persona mayor |
| Conversación | Frases sugeridas (ayuda para quien prefiere tocar en vez de hablar) | `conversacion_guion.json` → `frases_sugeridas_demo` | Persona mayor |
| Conversación | Aviso "Hoy no se guardará nada" | Consentimiento `compartir_familiar` no vigente | Persona mayor |
| Entrada | Perfil y usuario de prueba; teléfono "+52 55 0000 0000" solo de muestra | Usuarios ficticios (`/auth/demo`); autenticación simulada: no se escribe ni se envía ningún número | Cualquiera |
| Ajustes | "Repasar mis permisos con Cochi" | Los mismos datos que la configuración inicial | Persona mayor |
| Conversación / configuración | Interruptor "Voz de Cochi", botones "Escuchar" y aviso "En este aparato no hay una voz en español…" | Texto de la respuesta → voz generada en nuestro servicio de voz, en memoria (P15); el MP3 espera en la memoria de la API ⚙ 2 min, detrás de un enlace temporal aleatorio, para que el reproductor lo pida; no se guarda. Respaldo: voz del propio aparato, nunca voces de red (P10) | Persona mayor |
| Entrada (app instalada) | Botón "Servidor" y pantalla "Conectar con el servidor" | Dirección de la computadora del equipo, guardada en el teléfono (AsyncStorage). Es lo único que la app guarda en el aparato; nunca nada de las pláticas (P17) | Quien instala la app |
| Ajustes | Tarjeta "La voz de Cochi" ("Voz de mujer" / "Voz de hombre") | La elección vive en la memoria de la app (no se guarda en ningún lado) y viaja en cada `POST /voz/cochi` (P15) | Persona mayor |
| Conversación | Botón "Toque y hable" con el estado "Escuchando" y la burbuja con lo que se entendió | Audio del micrófono → servicio de voz (Whisper) → texto del turno; el audio y el texto solo viven en memoria durante el turno; la API devuelve lo entendido solo a la persona que habló (`POST /sesiones/{id}/turno-voz`, P15) | Persona mayor |
| B / C | Aviso "Su solicitud está pendiente" o "Ya está en la lista de {nombre}. Cuando le dé acceso, lo verá aquí." (y nada más) | Vinculo `solicitud_pendiente` / `aceptado` | Familiar sin acceso |
| C | Elegir a quién ver, si acompaña a varias personas | Vinculo del familiar | Familiar |
| C | "Tomas confirmadas hoy: 2 de 3" | TomaMedicamento de hoy + Medicamento (sin dosis) | Familiar `orden` 1 con permiso `medicamentos` |
| Cuenta / Ajustes | Usuario de prueba en uso y "Cambiar de usuario" | Autenticación simulada | Todos |
| Coordinación | Aviso "Este servicio no es de emergencia…", si ahora hay servicio y el horario de cobertura | Coordinador.horario_cobertura + reloj simulado (`/coordinacion`) | Coordinación |
| Coordinación | Contador de minutos en R4 inminente; "Registré un intento de contacto" (no cierra), "Atendida" y "Descartada" con nota | Alerta (plazo) + AccionFamiliar (`intento_contacto`, `llame`, `descarte`) | Coordinación |
| Panel de demo | "Hora de demo", reloj (+1 h, +24 h, +3 días, próximo vencimiento), cambio de usuario, reinicio de datos y estado del servidor | Reloj simulado y semilla (`/demo/*`, `/health`) | Quien presenta (solo en modo demo) |
| Panel de demo | Bitácora: eventos de alertas con quién hizo cada cambio, pláticas (solo los campos que se guardan, sin texto) y eventos técnicos | EventoAlerta + Sesion + EventoTecnico (`/demo/bitacora`) | Quien presenta (solo en modo demo) |
| Panel de demo | Enlaces de activación simulados ("Activar y entrar como…") y "Generar propuesta de ficha" (deshabilitado, hallazgo 4) | Buzón simulado en memoria + TokenActivacion (estado; el token solo como hash) | Quien presenta (solo en modo demo) |
| Mi familia | Familiares en orden de jerarquía y su estado | Vinculo (`orden`, `estado`, parentesco) + Familiar.nombre_pila | Persona mayor |
| Mi familia (P22) | «Llamar a {nombre}» y «Pedir a {nombre} que me llame», solo en los autorizados | Familiar.telefono (solo de los autorizados) / Alerta R1 a ese familiar | Persona mayor |
| Mi familia | "{nombre} ya activó su cuenta. ¿Quiere que vea cómo ha estado?" | Vinculo `aceptado` → `autorizado` | Persona mayor |
| Mi familia | "Pedir a {principal} que agregue a alguien" (o "Agregar" si no tiene familiares) | Alerta R5 (solo el nombre confirmado, en el motivo) / Familiar + Vinculo `invitado` | Persona mayor |
| Ajustes | "Estoy de viaje" hasta {fecha} | Persona.pausa_hasta | Persona mayor |
| Ajustes | "Así me gusta platicar": rasgos que Cochi pregunta (Sí / No) | RasgoFicha `propuesto`/`editado` → `confirmado`/`rechazado` | Persona mayor |
| Ajustes | "Borrar mi historial" | Borra `Sesion`; EventoTecnico `historial_borrado` (fecha) | Persona mayor |
| C · Panel | Gráficas: señales por día, días con plática por semana, comparación con su semana habitual, la plática le ayudó (2 o 4 semanas) | MIS.senales_por_dia, continuidad_semanal, linea_base, evolucion_sesion | Familiar `orden` 1 |
| Eventos de {nombre} | Línea de tiempo con filtros | MIS.eventos | Familiar `orden` 1 |
| Pendientes (Coordinación) | "Cómo va el servicio": atendidas a tiempo, tiempo para cerrarlas y llegan a Coordinación (P24) | MIS.indicadores desde Alerta y EventoAlerta | Coordinación |
| Ajustes → Mis medicamentos | Lista, agregar, cambiar hora, quitar, confirmar una propuesta | Medicamento (`estado`, `propuesto_por`) | Persona mayor |
| C · Panel | "Proponer un medicamento" y tomas de hoy | Medicamento `propuesto` + TomaMedicamento | Familiar `orden` 1 con permiso `medicamentos` |
| Teléfono de la persona | Aviso a la hora del medicamento, con su nombre (decisión del equipo del 27/11; también en la pantalla bloqueada) | Medicamento `activo` (nombre y hora); se programa en el teléfono, no sale del aparato | Persona mayor |
| Conversación | Aviso «En esta plática, {asistente} usa inteligencia artificial.» | AjusteSistema `cochi_ia` o `clasificador_ia` vigente al iniciar la plática, con clave y sin pasar del tope (`ia_cochi`, `ia_clasificador` de `POST /sesiones/iniciar`) | Persona mayor |
| Administración | Servicios: API, voz a texto, voz de Cochi, GPU o procesador, Claude | `/health`, `/salud` del servicio de voz, clave configurada (sí/no) y última respuesta o error de Claude (memoria de la API) | Administración |
| Administración | Interruptores e historial de cambios | AjusteSistema | Administración |
| Administración | Personas mayores, familiares principales y demás contactos | Persona + Vinculo (`autorizado`, `orden`) | Administración |
| Administración | Uso de la IA por día, gasto contra el tope, respuestas del guion por motivo, tiempos; conteos de seguridad | ContadorDiario + ⚙ `IA_TOPE_USD` | Administración |
| Administración | Parámetros ⚙ (solo lectura) | `config_reglas.json`, ajustes de la API (sin la clave ni el hash) y los de grabación de la app | Administración |
| Registro (P21) | «¿Quién va a registrarse?», datos de la persona, PIN de 8 dígitos | Persona + Cuenta (`hash_credencial`; el PIN nunca en claro) | Quien se registra |
| Registro (P21) | Código de invitación de un familiar, para compartirlo | TokenActivacion (en la base solo su hash; el código se muestra una vez) | Quien agregó al familiar |
| Aviso de privacidad (P21) | Texto del aviso (borrador 🔎) y «Acepto» | AceptacionAviso (`version`, `fecha`) | Cada usuario, al entrar por primera vez |
| Entrar (P21) | Teléfono y PIN, o correo y contraseña; «Cerrar sesión» | Cuenta + SesionApp (en el teléfono solo el token, cifrado) | Cada usuario |
| Familiar · Esperando (P21) | «Esperando que {nombre} confirme» | Consentimiento `compartir_familiar` sin otorgar + Vinculo no `autorizado` | El cuidador que registró a la persona |
| Familiar · Cambiar el PIN (P21) | PIN nuevo de la persona | Cuenta (`pin_cambiado_por`, `pin_cambiado_en`) | Familiar principal |
| A · Plática (P21) | «{familiar} cambió su PIN el {fecha}» | Cuenta (`pin_cambiado_por`, `pin_cambiado_en`, `pin_cambio_avisado`) | Persona mayor |
| Aviso push (P23) | «Corazón Chilango: tiene un aviso nuevo. Ábralo en la app.» | AparatoAviso + la alerta notificada (solo dispara el aviso; el texto es fijo) | Familiar o Coordinación notificados |
| Olvidé mi PIN (P23) | Código por correo y PIN nuevo | CodigoRecuperacion + Cuenta.correo_recuperacion (o el correo del principal) | Quien tenga ese correo |

## 3. Conservación (propuesta del equipo, a validar)
| Dato | Plazo |
|------|-------|
| Texto temporal | Se descarta al terminar el turno (máx. 24 h en proveedor externo, a verificar contractualmente) |
| Sesión, alerta, acciones | 12 meses desde el cierre |
| Historial de consentimientos | 12 meses |
| Medicamentos | Hasta que la persona los elimine |
| Cuenta y aceptaciones del aviso (P21) | Mientras la cuenta exista; después, 12 meses (como la bitácora) 🔎 |
| Sesiones de la app (P21) | Hasta «Cerrar sesión» o revocación; las revocadas se borran a los ⚙ 30 días |
| Respaldos de la base (P21) | Las últimas ⚙ 7 copias diarias |
| Si la persona fallece (equipo, 26/11) | Señales, ficha, medicamentos y contactos: 30 días después de verificar el acta (antes, el resumen si ella lo eligió). Bitácora mínima sin contenido emocional: 12 meses. No se guarda copia del acta (`docs/06` §B.2) 🔎 |

## 4. Cambios respecto al diseño inicial

Comparación entre el diccionario del kit de arranque (17/11/2026) y el modelo final (P11), que coincide campo por
campo con `api/app/models/` (revisado con un script en P11). Las decisiones v2 (D1–D16) están en `CAMBIOS_v2.md`.

| Entidad | Diseño inicial (17/11) | Modelo final | Cuándo y por qué |
|---------|------------------------|--------------|------------------|
| `Persona` | Sin contacto para momentos difíciles ni domicilio | + `contacto_dificil_tipo`, `contacto_dificil_id`, `domicilio_emergencia` | P12 paso 1 (19/11), D13: consentimiento informado en la configuración inicial |
| `Familiar` | `id`, `nombre_pila`, `telefono` | + `correo`, `apodos` | P12 paso 1, D10: alta con enlace de activación y «dile al Chava» |
| `Vinculo` | `rol` (`principal`/`alterno`); estados `solicitud_pendiente`/`autorizado`/`aceptado`/`revocado` | `orden` (1, 2, 3…) en lugar de `rol`; + `parentesco`; estados v2 `invitado` → `aceptado` → `autorizado`; + `alta_por`, `confirmacion_verbal_en` | Equipo 18/11: jerarquía de contactos sin dos principales. P12 paso 1, D10: solo `autorizado` recibe datos |
| `TokenActivacion` | No existía | Nueva: `familiar_id`, `hash_token`, `expira_en`, `usado_en` | P12 paso 1, D10: enlace de un solo uso; el token solo se guarda como hash |
| `Consentimiento` | Cuatro tipos | + `aviso_en_crisis`, `domicilio_emergencia`; un «no» queda como fila sin fechas | P12 paso 1, D13; P06: el «no» de la configuración inicial queda registrado |
| `RasgoFicha` | No existía | Nueva: `campo`, `valor`, `origen`, `estado`, `editado_por`, `confirmado_en` | P12 paso 1, D11: ficha de conversación; solo lo `confirmado` llega a Cochi |
| `Coordinador` | `horario_cobertura` sin formato | `"lun-vie 09:00-18:00; sáb 10:00-15:00"` | Equipo, P09: horario de cobertura; fuera de horario solo se informa |
| `Sesion` | Sin evidencia de regla ni señales de apertura | + `regla_alerta`, `alerta_id` (18/11); + `subsenales`, `senal_apertura`, `senal_cierre`, `hubo_malestar_fisico` (P12 paso 1) | Equipo 18/11: la sesión como evidencia de la alerta. D3, D4, D14 |
| `EventoTecnico` | `sesion_sin_consentimiento`, `solicitud_acceso` | + `historial_borrado` (solo la fecha) | P07: «Borrar mi historial»; R3 cuenta desde el borrado |
| `Alerta` | `prioridad` (`normal`/`informativa`/`alta`); `responsable_tipo` con principal y alterno; reglas R1–R4 | `nivel` 1–4 (R5 sin nivel); `responsable_tipo` `familiar`/`coordinacion` + `posicion_cadena`; reglas R1–R5; + `familiar_objetivo_id`, `notificados_adicionales` | Equipo 18/11: niveles y jerarquía. Integración del 19/11: R4 alta = nivel 3, inminente = nivel 4; R5 aparte; R1 a un familiar nombrado con la alerta ya abierta |
| `AccionFamiliar` | `llame`, `visite`, `descarte`, `intento_contacto`, `solicito_apoyo` | + `no_puedo_atender`, `agregue_contacto`, `llamo_911` | Equipo 18/11 («No puedo atender»); P12 paso 1: D10 y D7 |
| MIS | Tendencia, continuidad como «sesiones registradas» y pendientes | Continuidad en **días con plática**; tendencia por moda; + `linea_base` y `evolucion_sesion`; las sesiones «No era así» no cuentan | Equipo 18/11 (días, moda); P05: D12 y D14, y la exclusión de «No era así» |
| Nunca se guarda | Texto o audio, ubicación, nombres de terceros, resúmenes de IA | + detalle de dolores o del malestar físico, rasgos sin confirmar, detalle del protocolo de crisis; excepción: el nombre que la persona confirmó en una R5 | Integración del 19/11 (D3, D11 y la excepción de R5) |


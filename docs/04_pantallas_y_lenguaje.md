# 04 · Pantallas, textos y lenguaje

Capturas de referencia en `docs/referencias/Pantallas App/`. Se conserva la identidad visual
(verde azulado, naranja para acciones, rojo solo para SOS, tarjetas con borde grueso y sombra sólida),
pero se corrigen contenido y lenguaje.

## 1. Correcciones obligatorias (retroalimentación docente)

| Dónde | Hoy | Debe quedar |
|-------|-----|-------------|
| Dashboard / vista familiar | "Semáforo de Bienestar", "Bajo Riesgo", "Ansiedad / Soledad", "apatía" | Señales descriptivas con confianza + leyenda fija |
| Dashboard / vista familiar | "85% de positividad", escala 1–10, "8.2/10", "biomarcadores de voz" | "Señales de X en N de 7 días · confianza media" |
| Vista familiar | "Estado general: estable… ánimo positivo", "Óptimo" | "Esta semana predominaron señales de tranquilidad (confianza media)" |
| Login | `+34 600 000 000` | `+52 55 0000 0000` |
| Términos | "Noviembre de 2024", "112 / 911" | 2026, solo 911 |
| Alertas | "Resuelto", "En observación", "Alerta Atendida" sin responsable | Estados válidos + responsable + tiempo restante |
| SOS | Ambiguo | "SOS · Llame al 911 desde su teléfono. Corazón Chilango no monitorea esta llamada." |
| Términos | Una casilla "He leído y acepto" | Pantalla de permisos con un interruptor por tipo |
| Términos | "cifrado de extremo a extremo", "ningún tercero" | Declarar proveedor externo de voz y qué recibe (ID seudónimo, sin nombre) |
| Términos | Geolocalización y llamada de confirmación | Alerta prioritaria al familiar; sin ubicación salvo permiso |

## 2. Hallazgos adicionales del asesor (recomendado corregir)

Elementos que **muestran datos que el sistema no recolecta** o contradicen el diseño ético:

| Elemento | Problema | Propuesta |
|----------|----------|-----------|
| "Telemetría activa", "Monitoreando a", "Cuidado 24/7" | Lenguaje de vigilancia; promete atención continua | "Última conversación: hace 20 min" |
| "En casa" + ícono de ubicación | La ubicación no se guarda | Quitar |
| "Ciclo de sueño profundo +35 min", "Adherencia 92%" | Datos que no existen en el diccionario | Quitar; medicamentos como "Tomas confirmadas: 2 de 3 hoy" |
| "Tono de voz: cálido", "prosodia de voz" | No se guarda audio ni se analiza prosodia | Quitar |
| "Objetivo semanal 82% · 14 de 17 check-ins" | Premia el uso → contradice la mitigación del efecto ELIZA | Quitar o cambiar a "Días con plática: 5 de 7" sin meta |
| "Enviar fotos al marco inteligente" | Fuera de alcance | Quitar |
| Foto realista de la persona | Parece persona real | Avatar con iniciales |
| "¿Qué deseas hacer hoy?" | Tuteo | Trato de usted: "¿Qué desea hacer hoy?" |
| "Recomiendo una videollamada hoy antes de las 18:00" | Recomendación con tono de instrucción de IA | "Podría ser buen momento para llamarle" |
| Nombre "AdultCare" | El proyecto ahora se llama "Corazón Chilango" | Constante `APP_NAME` |

## 3. Pantallas del prototipo

Perfil **Persona mayor** (modo fácil: letra grande, botones grandes, voz):
1. **Inicio de sesión** — teléfono +52, "Entrar", "Escuchar ayuda por voz". (Autenticación simulada: lista de usuarios ficticios.)
   En **modo real** (P21, `01` §9) no hay lista de usuarios ni Panel de demo; en su lugar:
   - **1a. Bienvenida** (primera vez en el teléfono): "¿Quién va a registrarse?" con dos botones grandes, "Soy la
     persona mayor" y "Soy familiar o cuidador", y abajo "Ya tengo cuenta" y "Tengo un código de invitación".
   - **1b. Registro de la persona mayor**: nombre, teléfono (10 dígitos, sin espacios) y su PIN de 8 dígitos dos
     veces (teclado numérico, puntos en lugar de números, botón "Ver el PIN"); luego el aviso de privacidad y la
     configuración inicial con Cochi (punto 3), donde agrega a uno o varios familiares.
   - **1c. Registro del familiar o cuidador**: su nombre, teléfono, correo, contraseña y parentesco; el aviso; los datos de la persona
     (nombre, teléfono) y el PIN de 8 dígitos para ella; los demás familiares. Al final: "Cuando {nombre} entre en su
     teléfono con este PIN, Cochi le preguntará qué quiere compartir y con quién."
   - **1d. Código de invitación**: al agregar a un familiar, la pantalla muestra su código de un solo uso (vence en
     72 h) con "Compartir" (abre las apps del teléfono para mandarlo). Quien lo recibe toca "Tengo un código de
     invitación", lo escribe y crea su contraseña.
   - **1e. Entrar**: la persona mayor con su teléfono y su PIN; familiares y Coordinación con correo y contraseña.
     Tras 3 intentos fallidos: "Espere {minutos} minutos e intente de nuevo." Sin decir si la cuenta existe.
   - **1f. Aviso de privacidad** (borrador 🔎): el texto completo con "Escuchar", y "Acepto" / "No acepto". Sin
     aceptar no se entra. Se vuelve a mostrar si cambia la versión.
   - **"Cerrar sesión"** en Ajustes (persona mayor) y en Cuenta (familiar y Coordinación), con confirmación: "Para
     volver a entrar le pediremos su PIN." / "...su correo y contraseña".
   - **1g. Olvidé mi PIN** (P23): en "Entrar", para la persona mayor. Escribe su teléfono y "Mandar código"; el código
     llega al correo ligado (el de quien la registró, si ella lo autorizó, o el de su familiar principal) y no se dice
     a qué correo. Luego escribe el código (8 números, como llega: "4821 0937") y su PIN nuevo dos veces, y entra; o
     "Mandar otro código". El mensaje es el mismo exista o no la cuenta.
   - **1h. Avisos en el teléfono** (P23, familiar y Coordinación): al entrar, una tarjeta "Para avisarle aunque no
     tenga la app abierta, necesito permiso para mostrar avisos" con "Permitir avisos" y "Ahora no" (vuelve a
     aparecer al abrir la app otra vez). Si los avisos están apagados en el teléfono, lo dice, sin botón. El aviso dice
     solo "Corazón Chilango: tiene un aviso nuevo. Ábralo en la app."; al tocarlo abre Alertas (o Pendientes), también
     con la app cerrada. Solo en modo real y en el teléfono (en la web y en la demo no aparece).
2. **Selección de perfil** — Soy persona mayor / Soy familiar o persona cuidadora / Coordinación CC (nombre visible de Coordinación desde el 29/11, `COORDINACION_NAME`).
   En la app instalada (P17), al final, el botón "Servidor" lleva a "Conectar con el servidor". Ahí se escribe la
   dirección de la computadora, se prueba y se guarda en el teléfono. En la web no aparece.
3. **Configuración inicial con Cochi** (primer uso) — Cochi explica por voz cada permiso y la persona responde sí/no:
   compartir con familiar, recordatorios, ubicación (desactivado por defecto), aviso a Coordinación si nadie responde,
   **aviso en crisis** (con la explicación de la excepción), **contacto para momentos difíciles** (sin familia
   autorizada todavía: «Su familia aparecerá aquí cuando usted la autorice…»; al autorizarla se le pregunta, `09` §2,
   #72), **domicilio de emergencia**. Después, preguntas de la ficha de conversación ("¿Cómo le gusta que le llame?"). Si no hay familiares,
   alta del primero por voz (caso C). En Ajustes: los mismos interruptores, uno por tipo, con "Escuchar".
4. **A · Platicar** (más simple desde P19, decisión del equipo del 27/11) — "¡Hola, Carmen!", "¿Qué desea hacer
   hoy?", botón "Toque y hable" más alto, próximo recordatorio con "Ya me la tomé", SOS. Banner discreto arriba
   cuando se avisó a su familia (ver §4). Los permisos activos y "Dejar de compartir" pasan a Ajustes (dejar de
   compartir también se pide por voz). Con voz (P15), la app escucha al tocar "Toque y hable" y deja de escuchar al
   tocar de nuevo o tras ⚙ 4.5 s de silencio, máximo ⚙ 60 s; sin micrófono o sin permiso, la persona escribe o toca
   una frase.
5. **Conversación con Cochi** — burbujas (la de la persona muestra lo que se entendió de su voz), frases sugeridas
   (guion), respuesta en voz alta con la voz generada en nuestro servicio de voz (P15), botón "Terminar plática".
   Con voz (P15), el botón "Toque y hable" de abajo también dice el estado: "Toque y hable", "Escuchando · Toque
   para terminar" (ícono de detener) o "Pensando". Mientras escucha no se pueden mandar frases ni terminar la plática.
   Sin micrófono queda el estado de antes (Lista para escucharle / Escribiendo / Pensando).
   Cuando en la plática hay IA (P18: Cochi conversa con IA, o la IA da la señal), arriba de las burbujas aparece un
   aviso fijo con ícono y texto («En esta plática, {asistente} usa inteligencia artificial.»); al tocarlo se despliega
   ahí mismo «Qué pasa con lo que platica». Lo deciden los interruptores que había al empezar la plática.
   Fuera de crisis, Cochi nunca ofrece avisar ni anuncia avisos automáticos en las burbujas (banner); solo confirma
   lo que la persona pidió (R1). Al terminar: "Guardé solo cómo se sintió hoy, no lo que me contó."
   **Modo crisis** (R4): Cochi dice con transparencia que avisó (textos del protocolo) y aparece el **botón de
   crisis** "Hablar con alguien ahora" — ancho completo, fijo abajo, color de acción urgente distinto del SOS,
   **pulso lento** (escala 1 → 1.06, ciclo 1.5–2 s, sin destellos ni cambios bruscos de color; nunca más de 3 cambios
   por segundo, WCAG 2.3.1); si el sistema tiene "reducir movimiento" activado, sin animación (solo tamaño y color);
   vibración suave **una sola vez** al aparecer; Cochi lo menciona por voz. Al tocarlo abre el marcador con la Línea
   de la Vida (800 911 2000). "Terminar plática" se oculta mientras dure el modo crisis.
6. **Ajustes** — "Dejar de compartir" y los permisos activos (desde P19), **"Mis medicamentos"** (P19: agregar con
   nombre y hora, sin dosis; desde P20 la hora se escribe a mano, con «− 1 hora», «+ 1 hora», «− 15 min» y
   «+ 15 min» debajo, las dos opciones a la vista (#41); cambiar la hora; quitar; confirmar o rechazar lo que propone su familiar principal; a la
   hora de cada uno, un aviso en el teléfono), permisos, mis familiares (en orden de jerarquía; desde P22, en cada
   autorizado, «Llamar a {nombre}», que abre el marcador, y «Pedir a {nombre} que me llame», con confirmación, #55) y solicitudes (sin botón "Agregar" si ya tiene
   familiares; en su lugar "Pedir a {principal} que agregue a alguien"), pausa/viaje, "Mis señales" con "No era así",
   "Así me gusta platicar" (rasgos confirmados, con borrar; desde P20, "Agregar algo": elige qué quiere contar, un
   botón grande por campo, y lo escribe; «Cómo le hablo» con dos botones, "De usted" y "De tú"; queda confirmado
   porque lo escribió ella, #44), borrar historial. Con la voz del servidor (P15),
   "La voz de Cochi": "Voz de mujer" (la de omisión) o "Voz de hombre"; al tocar una, Cochi la dice.

Perfil **Familiar**:
7. **B · Seguimiento** — lista de alertas: fecha, motivo en lenguaje simple, nivel en lenguaje simple, estado
   (texto + ícono), responsable, "vence en 5 h"; detalle con Llamé / Visité / Descarté / No puedo atender + nota;
   aviso de contacto alterno notificado. **#69 (29/11)**: "Descarté" se confirma con «¿Descartar la alerta?» ·
   «Descartar cierra la alerta y ya no pasa a nadie más.» (más «Si usted no puede atenderla, mejor toque «No puedo
   atender».» cuando ese botón está). "No puedo atender" sin tener la alerta asignada se confirma con «La alerta sigue
   con quien la tiene ahora. Usted podrá seguir viéndola y, si más adelante le tocara, pasará a quien sigue.»
8. **C · Panel** (antes «Resumen»; P19, #39 y #40). Estilo más ligero que el resto (menos bordes y sombras,
   tarjetas compactas), con letra de al menos 16 pt y objetivos de 56 dp. Periodo de 2 o 4 semanas. Gráficas
   interactivas, cada una con su versión en texto para el lector de pantalla y sin puntajes, escalas ni semáforos:
   señales por día (ícono y palabra; tocar un día muestra su detalle), días con plática por semana, comparación con
   su semana habitual (desde 14 días) y "la plática le ayudó". Debajo: "Eventos de {nombre}", alertas pendientes,
   "Solicitar apoyo humano" y, con el permiso `medicamentos`, las tomas de hoy y "Proponer un medicamento". Lo que
   sigue describe lo que ya mostraba el resumen y se conserva en el panel:
   tendencia semanal descriptiva (una fila por día con la señal del día, ícono y palabra, **sin
   confianza** y sin puntajes) y un resumen semanal con confianza ("Señales de tranquilidad en 3 de 7 días · confianza media"),
   leyenda fija, "Días con plática: 5 de 7", "Alertas pendientes: 1", "La plática le ayudó en N de M sesiones",
   comparación con su semana habitual (tras 14 días), botones "Llamar" y "Solicitar apoyo humano".
   Tras revocación o con permiso vencido, B y C muestran **solo** el aviso correspondiente (y una R4 abierta que haya
   recibido).
8a. **Eventos de {nombre}** (P19, solo principal) — línea de tiempo por día, con filtros (pláticas, alertas,
   permisos, medicamentos): platicó y su señal (sin texto), días sin plática, alertas y quién las atendió, cambios de
   permisos, contactos autorizados y, con el permiso `medicamentos`, tomas confirmadas. Nunca lo que se platicó.
7a. **Esperando** (P21, el cuidador que registró a la persona, mientras ella no confirma): "Esperando que {nombre}
   confirme. Cuando entre en su teléfono, Cochi le preguntará qué quiere compartir y con quién." Con la lista de los
   familiares que agregó y sus códigos de invitación vigentes. Ninguna señal ni alerta.
8b. **Contactos** (solo principal) — lista de contactos en orden de jerarquía y su estado; formulario de alta (nombre,
   parentesco, teléfono, correo, apodos); atender R5 desde aquí. El teléfono se escribe con **10 dígitos, sin
   espacios** (teclado numérico); la app agrega el +52 al guardar (P20, #42). El mismo formulario está en "Mi familia"
   y en la configuración inicial.
8c. **Ficha de conversación** (solo principal) — rasgos propuestos por la IA con Editar / Descartar; leyenda
   "{persona} confirmará cada rasgo con Cochi". Desde P20, "Proponer algo": elige el campo y lo escribe; queda
   pendiente hasta que {persona} lo confirme en "Así me gusta platicar" o con Cochi (regla 5c, #44).
8d. **Alerta R4** — encabezado "Conviene que hoy le llame", nivel en lenguaje simple, guía breve: "Pregúntele cómo
   está y escúchele sin juzgar. Si está con {nombre} y hay algo con lo que pudiera hacerse daño, póngalo fuera de su
   alcance. Si hay peligro, llame al 911". Al familiar se le habla **de usted**, igual que en el resto de la app
   (decisión del equipo en P08).
8e. **Cuenta → "Cambiar el PIN de {nombre}"** (P21, modo real, solo principal): el PIN nuevo dos veces y el aviso
   "{nombre} sabrá que usted lo cambió: {asistente} se lo dirá en su siguiente plática." Con "Cerrar sesión" debajo.
8f. **Contacto único** (P24, #73 y #74):
   - **Invitación** arriba de Alertas y de "¿A quién quiere ver?" cuando otra persona lo agregó como contacto y él ya
     tenía cuenta: "Quieren tenerle como contacto" · "{nombre} quiere que usted sea su contacto ({parentesco}). Si
     acepta, {nombre} decide después qué puede ver usted." con "Aceptar" y "No aceptar" (pide confirmar).
   - **Cuenta → "Mi teléfono"** (modo real): el familiar cambia su propio teléfono, 10 dígitos; si ya es de otro
     contacto, lo dice.
   - **Contactos → "Corregir su teléfono"** (principal): solo en los contactos que todavía no aceptan; si el contacto
     ya tiene cuenta, dice que lo cambia él. El estado "invitado" dice "Todavía no acepta ser contacto".
   - Agregar un teléfono que ya está en la lista: "Ese teléfono ya está en la lista."

Perfil **Coordinación**:
9. **Pendientes de seguimiento humano** — lista con ID seudónimo, nombre de pila, teléfono ficticio (solo en este
   estado), nivel en lenguaje simple, motivo, "Pendiente desde…" (si una R4 alta pasó a la familia, #70: «Pasó a
   {nombre}, de su familia, el {fecha}, porque no se confirmó contacto a tiempo. Usted puede seguir atendiéndola.»,
   sin el plazo del familiar) e intentos registrados; R4 inminente arriba, con
   contador de minutos ("Quedan 15 min" / "El plazo venció hace 5 min"). Arriba, el aviso "Este servicio no es de
   emergencia. Si hay peligro, llame al 911." y si ahora hay servicio (fuera de horario, cuándo vuelve); al final,
   el horario de cobertura completo (`06` §A). **P24 (pieza 4 del docente)**: arriba, "Cómo va el servicio" con
   tres tarjetas ("Atendidas a tiempo", "Tiempo para cerrarlas", "Llegan a Coordinación"), de los últimos 28 días,
   sin nombres, con "Esta semana" y por nivel; con menos de 5 alertas: "Aún hay pocas alertas para calcularlo". La
   lista va por vencimiento, con las R4 inminentes arriba. Detalle: "Llamar", historial, "Registré un intento de contacto" (no
   cierra), "Atendida" y "Descartada" con nota obligatoria (cierran; la alerta sale de la lista). Solo en R4
   inminente: guía, domicilio de emergencia y "Registré llamada al 911" con confirmación (no cierra; la app no marca
   sola). Sin tendencia, señales ni ficha (la API responde 403).

Perfil **Administración** (P18, para el equipo técnico; escala general):
10. **Entrar** — desde la entrada, el botón discreto "Administración" (como "Servidor") pide la contraseña. Tras 3
    intentos fallidos dice cuánto falta para volver a intentar (5 min, luego 10 min y después 1 h).
11. **Administración** — secciones:
    - Servicios: API, voz a texto, voz de Cochi, GPU o procesador, Claude (clave sí o no, modelos, última respuesta
      o último error) y el botón "Probar Claude".
    - Interruptores: "Cochi con IA" y "Clasificador con IA", con confirmación; aplican desde la siguiente plática para
      todos. Debajo, el historial de cambios (quién y cuándo).
    - Usuarios: personas mayores, familiares principales y demás contactos.
    - Uso de la IA por día: turnos con IA y con guion, llamadas, tokens, gasto contra el tope, respuestas del guion
      por motivo y tiempos de respuesta (promedio y máximo).
    - Seguridad: «posible crisis», marcas de crisis de Cochi y respuestas que bloqueó el filtro. Solo conteos.
    - Parámetros ⚙, solo para ver.
    Nunca muestra texto de pláticas ni datos de una persona.

**Panel de demo** (solo con la API en `MODO=demo`, siempre en la escala general porque lo usa quien presenta):
- **Hora de demo** en una franja de una línea bajo el encabezado de todas las pantallas ("Hora de demo: lun 23 nov,
  09:00"); al tocarla se abre el Panel encima de cualquier pantalla. También desde el acceso discreto de la entrada.
- Reloj simulado (+1 h, +24 h, +3 días e "Ir al próximo vencimiento", con cuántos cambios hubo), cambio rápido de
  usuario sin volver a la entrada, reiniciar datos con confirmación.
- Bitácora: eventos de alertas (fecha, alerta, de → a, quién y motivo) con filtro por alerta; pláticas con solo lo
  que se guarda (señal y confianza, versión, experimental, consentimiento, regla de alerta); eventos técnicos.
- Enlaces de activación simulados con su estado y "Activar y entrar como {nombre}".
- "Generar propuesta de ficha": visible pero deshabilitado hasta resolver el hallazgo 4 (decisión del equipo, P09).

## 4. Textos fijos (van en `app/src/copy/es-MX.ts`)

- Leyenda: **"Resultado experimental. No es un diagnóstico."**
- SOS: **"Llame al 911 desde su teléfono. Corazón Chilango no monitorea esta llamada."**
- Cierre de sesión: "Guardé solo cómo se sintió hoy, no lo que me contó."
- Sin consentimiento: "Hoy solo vamos a platicar; no guardaré nada. Le notificaré a su familiar para que le ayude
  a activar de nuevo sus permisos."
- Nombre del asistente: **Cochi** (`ASSISTANT_NAME`).
- Botón de crisis: **"Hablar con alguien ahora"**.
- Textos del protocolo de crisis (R4, con o sin consentimiento): `data/seed/conversacion_guion.json` → `crisis`
  (no se escriben en componentes).
- Banner a la persona mayor (discreto, arriba de la pantalla; fuera de crisis):
  - R1 (además de la confirmación de Cochi): "Le avisamos a {familiar} que le gustaría platicar."
  - R2: "Le avisamos a {familiar} para que se comunique con usted."
- Nivel de la alerta para el familiar (propuesta, ver bitácora): nivel 1 "Conviene platicar pronto",
  nivel 2 "Conviene actuar hoy", nivel 3 "Atender cuanto antes", nivel 4 "Atender de inmediato". Los nombres
  internos de `01` §3 **no** se muestran.
- Familiar tras revocación: "{nombre} dejó de compartir el {fecha}."
- Familiar con permiso vencido: "El permiso de {nombre} para compartir con usted venció el {fecha}. Solo {nombre}
  puede renovarlo: en su app, Ajustes → Permisos → «Compartir con mi familia»."
- Inconcluso (filas por día del familiar y "Mis señales"): "Señal inconclusa".
- Coordinación (lista y detalle): "Este servicio no es de emergencia. Si hay peligro, llame al 911."
- Botón de Coordinación en R4 inminente: "Registré llamada al 911".
- Antes de pedir el micrófono (P15, aprobado el 26/11): "Para escucharle necesito usar el micrófono. Solo escucho
  mientras el botón dice «Escuchando»; tóquelo para terminar."
- «Qué pasa con lo que platica» (P15 y P16, aprobado el 26/11): "Cuando usted habla, su voz viaja a nuestro servidor
  solo para convertirla en texto; ahí se borra al terminar el turno y no se guarda. Mi voz también la produce nuestro
  servidor, sin servicios de otras empresas; si no está disponible, uso la voz de su teléfono o computadora. Lo que
  usted dice o escribe se usa solo durante la plática y luego se borra: {app} guarda solo la fecha, cuánto duró, una
  señal experimental de cómo se sintió y si mencionó algún malestar (sí o no); nunca sus palabras ni su voz. Cuando la
  conversación con inteligencia artificial está activa, el texto de cada turno se envía a Anthropic (Claude) solo
  para que yo pueda responderle, con los nombres cambiados y sin datos que le identifiquen. Si no está activa, le
  respondo con frases preparadas." Dice «no se guarda» (y no «no se graba») porque la app sí graba mientras el
  botón dice «Escuchando».
- Avisos de la plática por voz y la tarjeta «La voz de {asistente}» (P15, aprobados el 26/11): están en `es-MX.ts` →
  `conversacion.microfono` y `ajustes.vozCochi`. Cubren el micrófono sin permiso, el micrófono que no abre, «No le
  escuché bien. ¿Me lo repite?», «La grabación fue muy larga. ¿Me lo dice en partes más cortas?», el servicio de voz
  no disponible, y «Voz de mujer» / «Voz de hombre».

- Preguntas graduales cuando la plática se sensibiliza (P19, #37, aprobadas por el equipo el 27/11, provisionales
  hasta validarlas con especialistas): «¿Se ha sentido mal estos días? ¿Más de ánimo o del cuerpo?», luego «Ya veo.
  Cuénteme más, ¿qué ha sentido?» y, al tercer turno sensible, la pregunta directa de siempre. Viven en
  `conversacion_guion.json → crisis`.
- Aviso de IA en la plática (P18, aprobado por el equipo el 26/11): «En esta plática, {asistente} usa inteligencia
  artificial.» Los textos de la pantalla de administración (aprobados el 27/11) van en `es-MX.ts` →
  `administracion` y `entrada.administracion`.
- Conectar con el servidor y errores del formulario del familiar (P17, aprobados el 26/11): están
  en `es-MX.ts` → `entrada.servidor`, `configuracion.familiarErrores`, `errores.datosCampos` y `campos`. Ejemplos:
  «Escriba la dirección de la computadora donde corre {app}…», «En la demostración el teléfono debe tener este
  formato: +52 55 0000 0441.» y «Revise estos datos: teléfono, correo.»

## 5. Lenguaje prohibido

La lista mantenida está en `tools/lenguaje_prohibido.json` y se revisa con `python tools/check_lenguaje.py app/src`.
Errores (bloquean): semáforo, bajo/alto riesgo, ansiedad, apatía, positividad, biomarcador, escala 1–10, "/10",
óptimo, diagnóstico (fuera de la leyenda), depresión, +34, 112, 2024, resuelto, en observación, telemetría,
cifrado de extremo a extremo, ningún tercero, 24/7, colapso, desesperado/a, síntoma (los nombres internos de los
niveles no se muestran), "todo va a estar bien" / "todo estará bien" (promesa).
Advertencias (revisar): estable, monitoreo, riesgo, porcentajes junto a emociones.

## 6. Accesibilidad
- Texto base ≥ 18 pt (persona mayor ≥ 20 pt), botones ≥ 56 dp, contraste AA.
- Estados con texto + ícono; nunca solo color (daltonismo).
- Modo alto contraste y botón "Escuchar" en pantallas con texto largo.
- `accessibilityLabel` en todos los botones.
- Al escribir, la caja enfocada queda **arriba del teclado**, también en el teléfono; en Platicar la caja de texto
  sube pegada al teclado (P20, #43).
- **Actualizar deslizando** (P22, #56): en toda vista con datos, deslizar hacia abajo los vuelve a pedir al momento
  (alertas, panel, pendientes, familia…), además del refresco automático (⚙ 15 s en Alertas y Panel).
- **Teléfonos** (P22, #57): se escriben con 10 dígitos, sin «+52» ni espacios, y se muestran como «55 1234 5678».

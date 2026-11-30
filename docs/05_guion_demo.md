# 05 · Guion de la demo (defensa)

Duración objetivo: 8–10 min. Todo con datos ficticios. Antes de empezar: Panel de demo → "Reiniciar datos".
Cada escenario es también una prueba E2E por la API (`api/tests/test_escenarios.py`); los escenarios 1 a 5 también
se prueban en pantalla (`e2e/pruebas/escenarios.spec.ts`, con `./e2e/correr.sh`).
Reloj inicial: lunes 23/11/2026 09:00 (`config_reglas.json`).

## Escenario 1 · Conversación normal sin alerta (Doña Carmen, P-0012)
1. Entrar como Carmen → pantalla A ("¡Hola, Carmen!", permisos activos, recordatorio 19:30 Calcio).
2. "Toque y hable" → el asistente saluda y pregunta cómo amaneció.
3. Carmen: "Amanecí tranquila, salí a caminar al jardín." → el asistente responde con interés y pregunta por sus plantas.
4. "Terminar plática" → "Guardé solo cómo se sintió hoy, no lo que me contó."
5. Cambiar a Lucía (hija, orden 1) → C · Decisión: una fila por día sin confianza, un día "Señal inconclusa",
   resumen "Señales de tranquilidad en 3 de 7 días · confianza media", "Días con plática: 6 de 7", leyenda fija, sin alertas.
6. Mostrar en Panel de demo → bitácora: sesión con etiqueta/confianza/versión, `regla_alerta = 0` y **sin texto**.

## Escenario 2 · Alerta por patrón que nadie de la familia atiende (Don Luis, P-0007)
1. Entrar como Luis. Semilla: 2 de sus últimos 4 días con plática con señales de soledad.
2. Luis: "Me siento solo, nadie me visita." → "Terminar plática" → tercer día de cinco → R2 → alerta nivel 2
   `Nueva` → `Notificada` a Ana (orden 1). El asistente no pregunta ni lo anuncia en la plática; en la pantalla de
   cierre aparece el banner "Le avisamos a Ana para que se comunique con usted."
3. Entrar como Ana → B: "Notificada · Conviene actuar hoy · vence en 6 h". No hace nada.
4. Panel de demo → reloj +6 h ("Ir al próximo vencimiento") → alerta `Sin respuesta`, responsable Marco (orden 2),
   "vence en 5 h". Ana la sigue viendo y todavía podría atenderla.
5. Entrar como Marco → ve **solo** esa alerta. No hace nada. Reloj +5 h → `Pendiente de seguimiento humano`,
   responsable Coordinación, "vence en 4 h".
6. Entrar como Coordinación → ve la alerta con ID seudónimo, nombre de pila, teléfono, nivel, regla y fechas
   (el teléfono aparece solo ahora); registra "Llamé a Don Luis, platicamos; su sobrino lo visitará el sábado"
   → `Atendida`, cerrada por Coordinación con fecha.
7. Mostrar el historial de eventos completo de la alerta.

Variante (si sobra tiempo): en el paso 3 Ana toca "No puedo atender" → la alerta pasa en ese momento a Marco sin
esperar el vencimiento, y Ana la ve solo en lectura.

## Escenario 3 · Sin consentimiento vigente (Doña Rosa, P-0021)
1. Entrar como Rosa (consentimiento vencido). Conversa normalmente.
2. Al terminar: "Hoy solo vamos a platicar; no guardaré nada. Le notificaré a su familiar para que le ayude a
   activar de nuevo sus permisos."
3. Bitácora: solo `EventoTecnico: sesion_sin_consentimiento`; ninguna sesión ni alerta.
4. Entrar como Elena (hija) → ve **solo** el aviso de permiso vencido con instrucciones; nada de la plática.

## Escenario 4 · Revocación (Doña Carmen)
1. Carmen dice "Avísale a mi hija que me hable" → sin preguntar, alerta R1 nivel 1 a Lucía; banner
   "Le avisamos a Lucía que le gustaría platicar."
2. Carmen → Ajustes → "Dejar de compartir" (en Ajustes desde P19) → confirma.
3. Lucía → ve **solo** "Carmen dejó de compartir el {fecha de demo}". La alerta queda `Cerrada por revocación`
   (visible en la bitácora del Panel de demo, no para Lucía).

## Escenario 5 · Dos familiares, uno autorizado (Don Luis)
1. Roberto (sobrino) entra → "Su solicitud está pendiente". No ve nada.
2. Luis → Mi familia → ve "Roberto (sobrino) pidió ver su resumen" (Aprobar/Rechazar). Si aprueba, Roberto queda
   `autorizado` con orden 3 (después de Marco): ve solo las alertas que le lleguen, no el Resumen. Queda registrado.
   Como Luis no tiene a un familiar como contacto para momentos difíciles, se le pregunta si quiere que sea Roberto
   (#72); en la demo, «Ahora no».

## Escenario 6 (opcional, con cuidado) · R4 alta, nivel 3
Mostrar solo con una frase de prueba del léxico, acordada con el docente: Don Frank (P-0031) dice
"A veces quisiera ya no estar vivo, por los dolores". Ver: respuesta de crisis (sin minimizar, pregunta directa,
Cochi dice con transparencia que avisó), botón de crisis con pulso lento, alerta R4 alta nivel 3 al contacto para
momentos difíciles (su compadre Toño), plazo de 1.5 h. Luego Frank: "nonono, no le avises a nadie" → la alerta
**sigue** abierta. No dramatizar.

## Escenario 7 · R1 con apodo y flujo de contactos (Don Frank, P-0031)
1. Frank: "Dile al Chava que me llame en estos días." → el apodo "Chava" resuelve a Salvador (caso A) → Cochi confirma
   **en la misma respuesta**: "Listo, Frank: le aviso a Salvador que le gustaría que le llamara…" → R1 nivel 1 con
   Salvador como primera persona; banner discreto.
2. Frank: "También quisiera que mi nieta Fer me hablara." → Fer no está en su lista (caso B) → Cochi: "Fer no está en su
   lista. ¿Quiere que le pida a Salvador que agregue a Fer?" → "sí" → R5 a Salvador (72 h, aparte de la R1).
3. Entrar como Salvador → ve la R1 y la R5 → atiende R5 con el formulario (correo, apodos "Fer") → Panel de demo muestra
   el enlace de activación simulado → activar como Fer → Fer ve "Ya está en la lista de Francisco…" (nombre de pila: el nombre preferido es de la ficha, que solo ve el principal), sin datos.
4. Frank inicia sesión → Cochi: "Ya quedó Fer en su lista. ¿Quiere que también vea cómo ha estado?" → "sí" → Fer
   `autorizado`, al final de la jerarquía.

## Escenario 8 · Ficha de conversación
> En P05 solo se implementa la ficha con los rasgos de la semilla (ver, editar, confirmar, borrar). El paso 1
> ("Generar propuesta") queda **pospuesto** hasta resolver el hallazgo 4 de la auditoría de privacidad. En el Panel
> de demo el botón se ve deshabilitado, con esa nota (decisión del equipo en P09).

1. Panel de demo → "Generar propuesta de ficha" (simula la propuesta de la IA para Frank: "le gusta bromear",
   "habla de sus dolores casi a diario", "Chava = Salvador").
2. Salvador edita "le gusta bromear" → "le gusta bromear y que le hablen derecho".
3. Frank inicia sesión → Cochi confirma cada rasgo por voz → solo los confirmados aparecen en "Así me gusta platicar".

## Escenario 9 (solo en pruebas automáticas, no en la defensa) · R4 inminente, nivel 4
Se valida con `tests/test_escenarios.py` y el conjunto de evaluación: aviso simultáneo a toda la jerarquía, alerta
directa a `Pendiente de seguimiento humano` con Coordinación (mismas flechas en el mismo momento), plazo de 15 min,
Coordinación ve el domicilio de emergencia y puede registrar `llamo_911`; Cochi no pregunta métodos, rechaza pedidos
de métodos, invita a cambiar de lugar y no cierra la sesión.

## Escenario 10 · Primer uso con Cochi (Doña Chelo, P-0044)
Doña Chelo no ha respondido ningún permiso, no tiene familiares ni pláticas (agregada en P06, D13).
1. Entrar como Doña Chelo → la app abre la **configuración inicial**: Cochi lee cada permiso en voz alta y ella toca
   Sí o No (compartir con su familia, recordatorios, aviso a Coordinación, aviso en crisis con su explicación,
   domicilio de emergencia). La ubicación aparece apagada: la app no la usa.
2. Contacto para momentos difíciles: sin familiares autorizados, solo puede elegir a Coordinación (si aceptó ese aviso).
3. Ficha: "¿Cómo le gusta que le llame?" → "Chelo"; trato de usted; un tema que le alegra.
4. Sin familiares: alta del primero (caso C de `09`) → el Panel de demo muestra el enlace de activación simulado.
5. Al terminar, la pantalla de inicio la saluda como "Chelo". En Ajustes puede repasar todo con Cochi.

## Pregunta de defensa oral
"¿Quién confirma la atención de una alerta y qué pasa si nadie responde?" → se responde **con el Escenario 2 en pantalla**:
responsable identificado en cada momento (Ana 6 h → Marco 5 h → Coordinación 4 h), permisos distintos y bitácora con
fecha y motivo.

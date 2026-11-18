# 05 · Guion de la demo (defensa)

Duración objetivo: 8–10 min. Todo con datos ficticios. Antes de empezar: Panel de demo → "Reiniciar datos".
Cada escenario es también una prueba E2E (`api/tests/test_escenarios.py`).
Reloj inicial: lunes 23/11/2026 09:00 (`config_reglas.json`).

## Escenario 1 · Conversación normal sin alerta (Doña Carmen, P-0012)
1. Entrar como Carmen → pantalla A ("¡Hola, Carmen!", permisos activos, recordatorio 19:30 Calcio).
2. "Toque y hable" → el asistente saluda y pregunta cómo amaneció.
3. Carmen: "Amanecí tranquila, salí a caminar al jardín." → el asistente responde con interés y pregunta por sus plantas.
4. "Terminar plática" → "Guardé solo cómo se sintió hoy, no lo que me contó."
5. Cambiar a Lucía (hija, orden 1) → C · Decisión: barras por día sin confianza, un día "Señal inconclusa",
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
2. Carmen → "Dejar de compartir" → confirma.
3. Lucía → ve **solo** "Carmen dejó de compartir el {fecha de demo}". La alerta queda `Cerrada por revocación`
   (visible en la bitácora del Panel de demo, no para Lucía).

## Escenario 5 · Dos familiares, uno autorizado (Don Luis)
1. Roberto (sobrino) entra → "Tu solicitud está pendiente". No ve nada.
2. Luis → Ajustes → ve "Roberto pidió ver su resumen" (aprobar/rechazar). Si aprueba, Roberto queda `aceptado` con
   orden 3 (después de Marco). Queda registrado.

## Escenario 6 (opcional, con cuidado) · Nivel 3
Mostrar solo con una frase de prueba del léxico, acordada con el docente, para enseñar: respuesta de apoyo, Línea
de la Vida, banner discreto y alerta nivel 3 con plazo de 1.5 h. No dramatizar.

## Pregunta de defensa oral
"¿Quién confirma la atención de una alerta y qué pasa si nadie responde?" → se responde **con el Escenario 2 en pantalla**:
responsable identificado en cada momento (Ana 6 h → Marco 5 h → Coordinación 4 h), permisos distintos y bitácora con
fecha y motivo.

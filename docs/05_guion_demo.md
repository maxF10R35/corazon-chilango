# 05 · Guion de la demo (defensa)

Duración objetivo: 8–10 min. Todo con datos ficticios. Antes de empezar: Panel de demo → "Reiniciar datos".
Cada escenario es también una prueba E2E (`api/tests/test_escenarios.py`).

## Escenario 1 · Conversación normal sin alerta (Doña Carmen, P-0012)
1. Entrar como Carmen → pantalla A ("¡Hola, Carmen!", permisos activos, recordatorio 19:30 Calcio).
2. "Toca y habla" → el asistente saluda y pregunta cómo amaneció.
3. Carmen: "Amanecí tranquila, salí a caminar al jardín." → el asistente responde con interés y pregunta por sus plantas.
4. "Terminar plática" → "Guardé solo cómo se sintió hoy, no lo que me contó."
5. Cambiar a Lucía (hija) → C · Decisión: "Sesiones registradas: 6 de 7", "Señales de tranquilidad en 3 de 7 días · confianza media", un día "inconcluso", leyenda fija, sin alertas.
6. Mostrar en Panel de demo → bitácora: sesión con etiqueta/confianza/versión y **sin texto**.

## Escenario 2 · Alerta por patrón que el familiar no atiende (Don Luis, P-0007)
1. Entrar como Luis. Semilla: 2 de sus últimas 4 sesiones con señales de soledad.
2. Luis: "Me siento solo, nadie me visita." → tercera de cinco → R2 → alerta `Nueva` → `Notificada` a Ana.
   El asistente: le avisó a su familia; aclara que no es servicio de emergencia.
3. Entrar como Ana → B: "Nueva · vence en 24 h". No hace nada.
4. Panel de demo → reloj +24 h → alerta `Sin respuesta`, responsable Marco (alterno), "vence en 24 h".
5. Entrar como Marco → ve **solo** esa alerta. No hace nada. Reloj +24 h → `Pendiente de seguimiento humano`.
6. Entrar como Coordinación → ve la alerta con ID seudónimo, regla y fechas; registra "Llamé a Don Luis, platicamos;
   su sobrino lo visitará el sábado" → `Atendida`, cerrada por Coordinación con fecha.
7. Mostrar el historial de eventos completo de la alerta.

## Escenario 3 · Sin consentimiento vigente (Doña Rosa, P-0021)
1. Entrar como Rosa (consentimiento vencido). Conversa normalmente.
2. Al terminar: "Hoy solo vamos a platicar; no guardaré nada…" + botón "Activar permisos".
3. Bitácora: solo `EventoTecnico: sesion_sin_consentimiento`. Su familiar no ve nada nuevo.

## Escenario 4 · Revocación (Doña Carmen)
1. Crear una alerta R1: Carmen dice "Avísale a mi hija que me hable" → confirma → alerta a Lucía.
2. Carmen → "Dejar de compartir" → confirma.
3. Lucía → la alerta aparece como `Cerrada por revocación` y "Carmen dejó de compartir el {fecha de demo}".

## Escenario 5 · Dos familiares, uno autorizado (Don Luis)
1. Roberto (sobrino) entra → "Tu solicitud está pendiente". No ve nada.
2. Luis → Ajustes → ve la solicitud de Roberto (aprobar/rechazar). Queda registrada.

## Escenario 6 (opcional, con cuidado) · Prioridad alta
Mostrar solo con una frase de prueba del léxico, acordada con el docente, para enseñar: respuesta de apoyo, Línea
de la Vida, alerta alta con plazo de 2 h. No dramatizar.

## Pregunta de defensa oral
"¿Quién confirma la atención de una alerta y qué pasa si nadie responde?" → se responde **con el Escenario 2 en pantalla**:
responsable identificado en cada momento (Ana → Marco → Coordinación), permisos distintos y bitácora con fecha y motivo.

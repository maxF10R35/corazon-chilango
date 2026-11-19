# P07 · App: persona mayor (pantalla A, conversación, SOS, ajustes)

```
Fase 7. Pantallas del perfil persona mayor según docs/04 §3 (puntos 4, 5 y 6) y la trazabilidad
de docs/02 §2. Ningún elemento sin fila en esa tabla.

1. Pantalla A · Operación (basada en pantalla_principal.png, corregida):
   "¡Hola, {nombre}!", "¿Qué desea hacer hoy?", botón circular "Toque y hable", estado de escucha
   con texto (Lista para escucharle / Escuchando / Pensando), chips de permisos activos,
   próximo recordatorio con botón "Ya me la tomé", "Dejar de compartir" (confirmación en 2 pasos),
   SOS, barra inferior (Platicar · Mi familia · Ajustes).
2. Conversación:
   - Llama a /sesiones/iniciar y lee el saludo en voz alta (expo-speech, voz es-MX si existe).
   - Entrada por texto + chips con frases_sugeridas_demo del guion (simula la voz).
   - Burbujas grandes; las del asistente se leen en voz alta (botón para silenciar).
   - Sin confirmación de R1: el asistente nunca pregunta si debe avisar ni lo anuncia en las
     burbujas. Cuando la API devuelve `banner`, se muestra un banner discreto arriba con el texto
     de docs/04 §4 ("Le avisamos a {familiar}…").
   - "Terminar plática" → /terminar → mensaje de cierre (y banner si R2 se cumplió). El historial
     de burbujas se borra del estado al salir de la pantalla (no se guarda en AsyncStorage ni en
     ningún lado).
   - Si no hay consentimiento, banner suave arriba: "Hoy no se guardará nada".
3. Ajustes: permisos (reusa P06), mis familiares en orden de jerarquía y solicitudes pendientes
   ("Roberto pidió ver su resumen": aprobar/rechazar), pausa "Estoy de viaje" con fecha fin,
   "Mis señales" (lista de días con señal y confianza, "Señal inconclusa" si es baja, y botón
   "No era así"), "Borrar mi historial" (confirmación en 2 pasos).
4. Reconocimiento de voz real: NO en esta fase. Deja un TODO con la interfaz preparada.

Verifica en el navegador los escenarios 1, 3 y 4 de docs/05 y descríbeme lo que viste en cada paso.
Al terminar: python ../tools/check_lenguaje.py src → 0 errores.
Muéstrame el plan antes de ejecutar.

IMPORTANTE (v2): incluye además las decisiones de docs/CAMBIOS_v2.md que aplican a esta fase: D1, D6 (modo crisis con textos del guion; sin 'Terminar plática' en crisis), D8 (botón de crisis con pulso lento y reducir movimiento), D9 (confirmación de R1 en la burbuja + banner), D11 (Ajustes: 'Así me gusta platicar'; sin botón Agregar si ya tiene familiares). Si ya implementaste esta fase antes de v2, usa P12 en lugar de repetirla.
```

**Cómo verifico**: recorre tú mismo el Escenario 1 en el navegador, con el sonido encendido.

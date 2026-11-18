# P07 · App: persona mayor (pantalla A, conversación, SOS, ajustes)

```
Fase 7. Pantallas del perfil persona mayor según docs/04 §3 (puntos 4, 5 y 6) y la trazabilidad
de docs/02 §2. Ningún elemento sin fila en esa tabla.

1. Pantalla A · Operación (basada en pantalla_principal.png, corregida):
   "¡Hola, {nombre}!", "¿Qué desea hacer hoy?", botón circular "Toca y habla", estado de escucha
   con texto (Lista para escucharle / Escuchando / Pensando), chips de permisos activos,
   próximo recordatorio con botón "Ya me la tomé", "Dejar de compartir" (confirmación en 2 pasos),
   SOS, barra inferior (Platicar · Mi familia · Ajustes).
2. Conversación:
   - Llama a /sesiones/iniciar y lee el saludo en voz alta (expo-speech, voz es-MX si existe).
   - Entrada por texto + chips con frases_sugeridas_demo del guion (simula la voz).
   - Burbujas grandes; las del asistente se leen en voz alta (botón para silenciar).
   - Confirmación de R1 con botones grandes Sí / No.
   - "Terminar plática" → /terminar → mensaje de cierre. El historial de burbujas se borra
     del estado al salir de la pantalla (no se guarda en AsyncStorage ni en ningún lado).
   - Si no hay consentimiento, banner suave arriba: "Hoy no se guardará nada".
3. Ajustes: permisos (reusa P06), mis familiares y solicitudes pendientes (aprobar/rechazar),
   pausa "Estoy de viaje" con fecha fin, "Mis señales" (lista de días con señal y confianza y
   botón "No era así"), "Borrar mi historial" (confirmación en 2 pasos).
4. Reconocimiento de voz real: NO en esta fase. Deja un TODO con la interfaz preparada.

Verifica en el navegador los escenarios 1, 3 y 4 de docs/05 y descríbeme lo que viste en cada paso.
Al terminar: python ../tools/check_lenguaje.py src → 0 errores.
Muéstrame el plan antes de ejecutar.
```

**Cómo verifico**: recorre tú mismo el Escenario 1 en el navegador, con el sonido encendido.

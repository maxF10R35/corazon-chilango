# P17 · APK instalable en la red local

```
Fase 17. Lee CLAUDE.md, docs/02 §2, docs/04 §3 y §4, docs/08 §8, app/app.config.ts y docs/INSTALAR_APK.md.
Antes de codificar presenta un plan corto y espera aprobación.

Meta: instalar la app en un teléfono Android (el del equipo, Android 16) y usarla contra la API y el servicio de voz
de la computadora del equipo por Wi-Fi. Sigue siendo la demo: usuarios de prueba, Panel de demo y reloj simulado.

A. Documentos: este prompt, backlog con la numeración nueva (P17 APK, P18 administración, P19 rediseño, P20 cuentas
   reales y modo real), docs/INSTALAR_APK.md y decisiones. Sin código.
B. App para Android: paquete mx.corazonchilango.app, versión, ícono; permisos solo de internet y micrófono; HTTP en la
   red local (expo-build-properties). En la pantalla de entrada, «Servidor»: escribir la dirección de la computadora,
   «Probar conexión» y guardarla en el teléfono (solo esa dirección; nunca nada de las pláticas). Error #38: al
   agregar un familiar en la configuración inicial, decir qué dato falta y por qué. Textos en es-MX.ts; pruebas con
   jest.
C. Compilar el APK en la computadora del equipo (Java, SDK de Android y Node de Windows; Gradle no corre dentro de
   WSL): un script que copia la app fuera de WSL, genera el proyecto de Android y compila. Una compilación a la vez,
   revisando el espacio en C: (lección del 25/11).
D. La computadora como servidor: API y servicio de voz con compose; el puerto 8000 en el firewall de Windows (el
   equipo corre el comando como administrador); pasar el APK al teléfono.
E. Pruebas en el teléfono: escenarios 1 a 5, grabación de voz nativa (AudioStream), voz de Cochi, SOS y botón de
   crisis; corregir lo que falle. Cierre con /revisar-lenguaje, /verificar-privacidad y /cerrar-fase.

Sin usuarios reales ni cifrado: solo datos ficticios y en una red de confianza (las cuentas reales llegan en P20).
```

**Cómo verifico**: el APK instalado en el teléfono platica por voz con Cochi contra la computadora por Wi-Fi; los
escenarios 1 a 5 se recorren desde el teléfono; la dirección del servidor se cambia sin volver a compilar.

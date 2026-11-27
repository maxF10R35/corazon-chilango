# P18 · Pantalla de administración: estado, interruptores, uso y conteos

```
Fase 18 (antes P17; el equipo la movió después del APK el 26/11). Lee CLAUDE.md, docs/02, docs/03, docs/04 y docs/08 §6–8. Antes de codificar presenta un plan corto y
espera aprobación.

Rol nuevo «Administración» (técnico, para el equipo), con contraseña acordada por el equipo. En la API se guarda
solo su hash, nunca en claro, y la contraseña no se escribe en los documentos.

Una pantalla web con:
- Estado de los servicios: API, servicio de voz (voz a texto, voz de Cochi, GPU) e IA (si Claude responde y con qué
  modelos).
- Interruptores que se pueden cambiar desde ahí: Cochi con IA o guion; clasificador con IA o palabras clave. Cada
  cambio queda como evento técnico (quién y cuándo).
- Número de usuarios: personas mayores y familiares (principales y demás contactos).
- Uso y costo de la IA: turnos por día, tokens, costo estimado, cuántas veces se usó el respaldo y por qué, tiempos
  de respuesta. Solo cifras, nunca texto.
- Señales de seguridad: cuántas «posible crisis» y [CRISIS] hubo, y cuántas respuestas bloqueó el filtro. Solo
  conteos.
- Parámetros ⚙ (silencio, tiempos máximos), solo para ver.

Actualiza la matriz de permisos (docs/03), las pantallas (docs/04) y el diccionario (docs/02). Pruebas de permisos
(nadie más ve ni cambia esto), de que la pantalla no muestra texto de pláticas y de que los interruptores funcionan.
Cierre con /revisar-lenguaje, /verificar-privacidad y /cerrar-fase.
```

**Cómo verifico**: entrar como Administración con la contraseña; apagar la IA desde la pantalla y ver que la
siguiente plática usa el guion; los conteos coinciden con la base; ningún otro rol entra (403).

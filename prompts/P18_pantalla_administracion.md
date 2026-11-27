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

## Decisiones del equipo (26/11), antes del plan

- **La persona sabe cuándo Cochi usa IA**: al empezar la plática, la API dice si Cochi usa IA y la app muestra un
  aviso (ícono y texto). El texto aprobado «Qué pasa con lo que platica» ya explica el caso con IA.
- **El interruptor vale para todos y se guarda en la base**: dos interruptores (Cochi con IA, clasificador con IA),
  una fila por cambio con quién y cuándo. Sin ningún cambio, vale `COCHI_IA` de `api/.env`. Un cambio aplica desde la
  **siguiente plática**: la que está en curso sigue como empezó, para que el aviso que vio la persona sea cierto.
- **Las cifras se guardan en la base** (solo números), por día **real**: el gasto ocurre en tiempo real, no en el
  reloj de la demo. Para no usar `datetime.now()` directo se agrega `clock.ahora_real()` (excepción anotada en
  CLAUDE.md).
- **Tope de gasto**: se compara con el total guardado en la base desde P18 (lo gastado antes no se registró). Se ve en
  la pantalla y se cambia en `api/.env`.
- **Contraseña temporal en esta etapa**, sin más medidas de seguridad que estas: en `api/.env` va solo su hash
  (`ADMIN_CLAVE_HASH`), que genera un script; la sesión de administración vive en la memoria de la API. Cada 3
  intentos fallidos hay que esperar: 5 min, luego 10 min y después 1 h. La contraseña no se escribe en ningún
  documento.
- **«Probar Claude»**: un botón que hace una llamada mínima (cuenta para el tope).


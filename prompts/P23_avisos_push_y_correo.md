# P23 · Prueba de P22, avisos push y correo real

```
Fase 23. Lee CLAUDE.md (regla 10), docs/01 §9 (avisos push y correo), docs/02 (AparatoAviso, CodigoRecuperacion),
docs/03 (casos 26 a 28), docs/04 §3 (puntos 1g y 1h), docs/CONFIGURAR_AVISOS_Y_CORREO.md y DECISIONES_PENDIENTES
(#46, #49, #60, #61). Antes de codificar presenta un plan corto y espera aprobación.

Meta: que el familiar se entere de una alerta aunque no tenga la app abierta y que los códigos lleguen por correo, sin
que ningún aviso ni correo lleve nada de las pláticas; y probar en el teléfono lo de P22.

A. APK 0.5.0 y filas 29 a 35 de docs/INSTALAR_APK.md (prueba de P22). Documentos: este prompt, docs/01, 02, 03, 04,
   CLAUDE.md regla 10, backlog (P23 y P24), decisiones y la guía de Firebase y del correo.
B. API, con pruebas primero (FCM y correo falsos en las pruebas; nunca sale nada real):
   - AparatoAviso (registrar y borrar el teléfono); envío por FCM HTTP v1 con la clave de servicio; aviso con texto
     fijo cuando una alerta queda notificada a alguien (al crearse, al escalar, R4 a todos); tokens que ya no valen
     se borran.
   - Correo SMTP configurable (api/.env); el código de invitación por correo; «Olvidé mi PIN» con CodigoRecuperacion
     (un solo uso, 30 min, 3 intentos, misma respuesta exista o no la cuenta).
   - Correos reales aceptados (regla 10); buzón de pruebas (Mailpit) en compose; scripts/probar_correo.py.
C. App: permiso de avisos y registro del teléfono al entrar (familiar y Coordinación), borrado al salir; tocar el
   aviso abre Alertas; «Olvidé mi PIN»; google-services.json opcional al compilar.
D. Pruebas en pantalla, capturas y /revisar-lenguaje por filas.
E. APK 0.6.0 y prueba en el teléfono (aviso push real y correo real, con Firebase y Gmail configurados).
F. Cierre con /verificar-privacidad, revisión de seguridad del código de recuperación y /cerrar-fase.
```

**Cómo verifico**: la prueba de P22 en el teléfono anotada; con Firebase configurado, al notificarse una alerta le llega
el aviso al teléfono del familiar con la app cerrada y al tocarlo abre Alertas; el código de invitación y el de «Olvidé
mi PIN» llegan por correo; sin configuración todo funciona como en P22; ningún aviso ni correo lleva texto de pláticas.

## Decisiones del usuario (28/11), antes del plan

- Se divide: P23 prueba de P22, avisos push y correo; P24 baja por fallecimiento.
- Firebase: el equipo crea el proyecto con la guía (`docs/CONFIGURAR_AVISOS_Y_CORREO.md`).
- Correo: un Gmail personal para pruebas; si el proyecto crece, uno empresarial o un servicio de correo.
- Se aceptan correos reales para probar con los del equipo (CLAUDE.md regla 10); semilla y pruebas, `@ejemplo.com`.
- El aviso push dice solo «Corazón Chilango: tiene un aviso nuevo. Ábralo en la app.» (sin nombre de la persona).

## Cómo se prueban los correos sin mandar correos de verdad

- Pruebas automáticas: correo y FCM falsos.
- Buzón de pruebas Mailpit (Docker): la API le manda los correos y se ven en el navegador; no salen a nadie.
- `scripts/probar_correo.py <su correo>`: con Gmail configurado, un correo real solo a usted.

## Riesgos

- Dos empresas más reciben algo (Google y el servicio de correo): sin nombres ni pláticas, pero va al aviso de
  privacidad (#60).
- Sin `google-services.json` el APK compila igual, pero no recibe avisos push.
- HTTP en la red local (#49) pesa más con correos y números reales.

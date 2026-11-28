# P21 · Cuentas y modo real (red local)

```
Fase 21. Lee CLAUDE.md, docs/01 §7 y §9, docs/02 (Cuentas), docs/03 (casos 19 a 24), docs/04 §3 (puntos 1a–1f, 7a y
8e), docs/09 §2, docs/aviso_privacidad_borrador.md y DECISIONES_PENDIENTES §J. Antes de codificar presenta un plan
corto y espera aprobación.

Meta: que la app funcione con cuentas propias, hora real y sin nada de la demo cuando la API corre con MODO=real, sin
romper la demo (MODO=demo) ni sus pruebas. Solo datos ficticios.

A. Documentos (sin código): este prompt, docs/01 §9, 02, 03, 04, 08, 09, CLAUDE.md, backlog (P21 y P22), decisiones
   y el borrador del aviso de privacidad (copia en entregas/).
B. API, con pruebas primero:
   - Cuenta, SesionApp y AceptacionAviso; PIN de 8 dígitos y contraseñas con scrypt; sesiones con token (en la base
     solo su hash); bloqueo escalonado (5 min, 10 min, 1 h) sin revelar si la cuenta existe.
   - Registro de la persona mayor y del familiar/cuidador; código de invitación (el TokenActivacion de siempre);
     el cuidador no ve nada hasta que la persona acepta el aviso y lo autoriza; el principal cambia el PIN (queda
     registrado y Cochi lo dice una vez).
   - MODO=real: sin X-Demo-User, sin /demo/*, sin semilla; reloj real con revisión de plazos cada minuto; la IA
     igual que en la demo (sin bloqueo, decisión del 28/11); respaldo diario de la base (7 copias); script para crear las cuentas de
     Coordinación.
   - Las pruebas de la demo siguen pasando; casos 19 a 24 de docs/03 con prueba.
   Al terminar: /security-review de los cambios de cuentas y sesiones.
C. App: entrada según el modo; bienvenida «¿Quién va a registrarse?»; registro de la persona y del cuidador; crear
   y escribir el PIN (8 dígitos, teclado numérico, «Ver el PIN»); entrar con teléfono y PIN o con correo y
   contraseña; aviso de privacidad con «Escuchar»; código de invitación con «Compartir»; sesión guardada
   (expo-secure-store, solo el token); «Cerrar sesión»; «Esperando que {nombre} confirme»; «Cambiar el PIN de
   {nombre}». Textos nuevos en es-MX.ts, marcados para /revisar-lenguaje.
D. Pruebas en pantalla contra una API aislada en MODO=real, accesibilidad y capturas; /revisar-lenguaje por filas.
E. APK 0.4.0 (elige el modo según el servidor) y prueba en el teléfono.
F. Cierre con /verificar-privacidad y /cerrar-fase.
```

**Cómo verifico**: con `MODO=real`, la persona y un cuidador se registran y entran desde el APK; el cuidador no ve
nada hasta que ella acepta el aviso y lo autoriza; la sesión sigue al reabrir la app y se pide el PIN solo después de
«Cerrar sesión»; un plazo vence solo con la hora real; `X-Demo-User` y `/demo/*` no funcionan; con `MODO=demo` todo
sigue igual y sus pruebas pasan.

## Decisiones del usuario (28/11), antes del plan

- **Fases**: P21 cuentas y modo real; P22 avisos (push y correo real) y baja por fallecimiento.
- **Un usuario por persona**, no una sesión del principal con los demás dentro: así siguen valiendo los permisos de
  cada quien, «Dejar de compartir» y el registro de quién cerró cada alerta.
- **Registro** al abrir la app por primera vez: «¿Quién va a registrarse?»
  - **Persona mayor**: hace toda la configuración y agrega a su o sus familiares.
  - **Familiar o cuidador**: configura la cuenta, agrega a los demás familiares y crea el PIN de la persona, ligado a
    su correo. Los permisos y quién ve qué los confirma la persona en su primera entrada (reglas 2 y 5c).
- **PIN de 8 dígitos**; se vuelve a pedir solo si se cierra la sesión. La persona entra con su teléfono y su PIN.
- **Olvidó el PIN** (P21): el principal le pone uno nuevo; queda registrado y Cochi se lo dice.
- **IA en modo real** (cambio del 28/11, al arrancar B): no se bloquea. Solo hay datos ficticios y el lanzamiento usará
  otra cuenta de Claude con contrato de cero retención.
- **Aviso de privacidad**: Claude escribe un borrador, se usa provisionalmente en la app y queda copia en `entregas/`.

## Bocetos (paso A)

Bienvenida (primera vez en el teléfono, modo real):

```
┌──────────────────────────────────┐
│ Corazón Chilango                  │
│                                   │
│   ¿Quién va a registrarse?        │
│ ┌───────────────────────────────┐ │
│ │  Soy la persona mayor         │ │
│ └───────────────────────────────┘ │
│ ┌───────────────────────────────┐ │
│ │  Soy familiar o cuidador      │ │
│ └───────────────────────────────┘ │
│  [ Ya tengo cuenta ]              │
│  [ Tengo un código de invitación ]│
└──────────────────────────────────┘
```

Crear el PIN (persona mayor, o el cuidador para ella):

```
Cree su PIN de 8 dígitos
┌──────────────────────────────┐
│ ● ● ● ● ● ● ● ●              │  ← teclado numérico
└──────────────────────────────┘
Escríbalo otra vez
┌──────────────────────────────┐
│ ● ● ● ● ● ● ● ●              │
└──────────────────────────────┘
[ Ver el PIN ]
[ Continuar ]
```

Código de invitación (al agregar a un familiar):

```
Listo, Fer quedó en la lista.
Para que entre, compártale este código:
     ┌───────────────┐
     │  K7M4-Q2XP    │
     └───────────────┘
Vence en 72 horas y sirve una sola vez.
[ Compartir ]   [ Listo ]
```

Familiar que registró a la persona (mientras ella no confirma):

```
Esperando que Carmen confirme
Cuando entre en su teléfono, Cochi le preguntará
qué quiere compartir y con quién.
Familiares que agregó:  Fer · nieta — código vigente
```

## Riesgos

- Es la primera vez que hay credenciales: revisión de seguridad al terminar B.
- HTTP en la red local: aceptable solo con datos ficticios y en una red de confianza (#49).
- Las pruebas de la demo usan `X-Demo-User`: en modo demo se queda; las del modo real usan sesiones.
- El aviso es un borrador sin revisión legal (#46, #47).

# P20 · Ajustes del celular (prueba del 28/11)

```
Fase 20. Lee CLAUDE.md, docs/02 (Familiar, RasgoFicha), docs/03 (casos 10, 17 y 18), docs/04 §3 (puntos 6, 8b y 8c)
y §6, docs/09 §2–§3 y DECISIONES_PENDIENTES §I (#41–#45). Antes de codificar presenta un plan corto y espera
aprobación.

Meta: que lo que falló o faltó en la prueba del APK 0.2.0 funcione en el teléfono, sin tocar lo que protege a la
persona.

A. Documentos (sin código): este prompt, docs/02, 03, 04 y 09, backlog (P20 ajustes, P21 cuentas reales) y decisiones.
B. API, con pruebas primero:
   - Teléfono de un contacto nuevo: acepta 10 dígitos («5500000441») y lo guarda como «+52 55 0000 0441»; sigue
     exigiendo un número ficticio (55 0000 xxxx, regla 10) y acepta el formato anterior.
   - Rasgos: la persona agrega uno (queda confirmado, origen formulario); el familiar principal propone uno (queda
     propuesto, origen familiar; 403 para los demás roles). Los 8 campos de docs/09; nombre y trato reemplazan al
     anterior; hasta 200 caracteres.
   - Cochi recibe todos los rasgos confirmados de un campo, no solo el último (repositorio.ficha_confirmada).
C. App:
   - Hora del medicamento escrita a mano (teclado numérico, «:» automático, error debajo del campo) con los cuatro
     botones debajo: las dos opciones a la vista (#41).
   - Teléfono: solo dígitos, hasta 10, teclado numérico; el error dice cuántos faltan (#42).
   - Teclado: react-native-keyboard-controller dentro de Pantalla; la caja enfocada queda arriba del teclado y, en
     Platicar, la caja de texto sube pegada a él (#43).
   - «Agregar algo» en «Así me gusta platicar» y «Proponer algo» en la ficha del familiar (#44).
   Textos nuevos en es-MX.ts, marcados para /revisar-lenguaje.
D. Pruebas en pantalla, accesibilidad y capturas; /revisar-lenguaje por filas.
E. APK 0.3.0 y prueba en el teléfono (filas 17–21 de docs/INSTALAR_APK.md).
F. Cierre con /verificar-privacidad y /cerrar-fase.
```

**Cómo verifico**: en el APK, un medicamento con la hora escrita se guarda y avisa; un contacto con 10 dígitos se
agrega; la caja enfocada queda arriba del teclado en Platicar, el alta de un contacto y la ficha; la persona agrega
un rasgo y Cochi lo usa en la siguiente plática; el que propone el familiar solo llega a Cochi con el «Sí» de ella.

## Decisiones del usuario (28/11), antes del plan

- **Nombre de la fase**: P20 son estos ajustes; las cuentas reales y el modo real pasan a P21.
- **#41**: se ven las dos opciones, escribir la hora y los botones.
- **#42**: 10 dígitos, sin espacios. Lo guardado y la semilla no cambian.
- **#43**: como en WhatsApp: la caja sube con el teclado.
- **#44**: agregan rasgos la persona (confirmado) y el familiar principal (propuesto; ella confirma).
- **#45**: el permiso de alarmas exactas no se pide. En la fila 21 se anota cuánto tarda el aviso y se revisa en P21.

## Bocetos (paso A)

Persona mayor · Mis medicamentos → Agregar (también «Cambiar la hora» y «Proponer un medicamento»):

```
Nombre del medicamento
┌──────────────────────────────┐
│ Calcio                       │
└──────────────────────────────┘
Hora (escríbala, por ejemplo 19:30)
┌──────────────┐
│ 19:30        │   ← teclado numérico; los «:» se ponen solos
└──────────────┘
O muévala con los botones:
[ − 1 hora ] [ + 1 hora ]
[ − 15 min ] [ + 15 min ]
[ Guardar ]  [ Cancelar ]
```

Familiar · Agregar un contacto (igual en Mi familia y en la configuración inicial):

```
Número de teléfono (10 dígitos, sin espacios)
┌──────────────────────────────┐
│ 5500000441                   │   ← solo dígitos, hasta 10
└──────────────────────────────┘
Le faltan 2 dígitos.               ← solo si falta algo, al enviar
```

Persona mayor · Así me gusta platicar → Agregar algo:

```
¿Qué quiere contarme?
[ Cómo le llamo ]  [ Cómo le hablo ]
[ Cómo le gusta platicar ]  [ Palabras suyas ]
[ Temas que le alegran ]  [ Temas que prefiere no tocar ]
[ De qué platica seguido ]  [ Sus preferencias ]

Temas que le alegran
┌──────────────────────────────┐
│ Su viaje a Acapulco          │
└──────────────────────────────┘
[ Guardar ]  [ Cancelar ]
```

Familiar · Cómo le gusta platicar a Carmen → Proponer algo: el mismo formulario; al guardar, «Carmen lo confirmará
en "Así me gusta platicar" o con Cochi».

Teclado (#43): toda pantalla con campos se desplaza para que la caja enfocada quede arriba del teclado; en Platicar
la caja de texto y su botón suben pegados al teclado, y la última burbuja queda a la vista.

## Riesgos

- `react-native-keyboard-controller` es nativo: solo se comprueba de verdad en el APK. En el navegador y en jest
  se usa su simulación.
- Los rasgos son texto libre que llega a Claude con la IA prendida, como los de hoy: pasan por `ocultar_datos` y el
  seudonimizador.
- El teléfono solo cambia al escribirse; lo guardado sigue con el formato de la semilla.

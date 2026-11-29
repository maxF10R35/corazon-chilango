# P22 · Ajustes de la prueba en modo real (28/11)

```
Fase 22. Lee CLAUDE.md (regla 10), docs/01 §3 (R1), docs/03 (caso 25), docs/04 §3 punto 6 y §6, docs/08 §4 (reglas
8 y 10 y las frases de acompañamiento), docs/09 §1 y DECISIONES_PENDIENTES §K (#53–#58). Antes de codificar presenta
un plan corto y espera aprobación.

Meta: que lo que se observó en la prueba del APK 0.4.0 funcione, sin tocar lo que protege a la persona.

A. Documentos e investigación (sin código): este prompt, docs/01, 02, 03, 04, 08 §4, CLAUDE.md regla 10, backlog
   (P22 ajustes, P23 avisos y baja), decisiones y las 10 frases de acompañamiento con sus fuentes, para aprobar.
B. API, con pruebas primero:
   - #54: reproducir con una prueba en modo real el aviso por nombre que no llegó; corregir, o que Cochi lo diga.
   - #57: teléfonos de 10 dígitos sin +52, cualquier celular; la semilla en 10 dígitos; las bases anteriores se
     convierten al arrancar.
   - #55: la persona ve el teléfono de sus familiares autorizados; «Pedir que me llame» crea la R1 nivel 1 (409 si
     no está autorizado; sin consentimiento no se crea).
   - #58: crisis.acompanamiento en conversacion_guion.json; una frase por turno sin repetirse, también en
     inminente; la guía de seguridad se repite solo cuando el léxico detecta crisis. Evaluador 33/33.
C. App: actualizar deslizando en Pantalla (todas las vistas con datos); refresco de 15 s en Alertas y Panel; «Llamar
   a {nombre}» y «Pedir a {nombre} que me llame» en Mi familia; teléfonos sin +52 (se muestran «55 1234 5678»).
D. Pruebas en pantalla (demo y modo real), accesibilidad y capturas; /revisar-lenguaje por filas.
E. APK 0.5.0 y prueba en el teléfono.
F. Cierre con /verificar-privacidad y /cerrar-fase.
```

**Cómo verifico**: en el APK, un aviso pedido por nombre llega al panel del familiar; deslizar hacia abajo actualiza;
desde Mi familia se abre el marcador y se pide la llamada; se acepta un celular real de 10 dígitos; después del aviso
de crisis Cochi dice una frase distinta en cada turno y la guía de seguridad vuelve solo con una frase de crisis;
el evaluador sigue en 33/33.

## Decisiones del usuario (28/11), antes del plan

- Esta fase es P22; los avisos push, el correo real y la baja por fallecimiento pasan a P23.
- #57: cualquier celular de 10 dígitos, sin «+52», en la demo y en modo real; correos `@ejemplo.com`; la semilla y
  las pruebas siguen ficticias; probar solo con el número propio del equipo (CLAUDE.md regla 10).
- #55: «Pedir que me llame» crea la misma R1 nivel 1 que pedirlo en la plática.
- #58: también en nivel inminente rotan las frases; la guía de seguridad se repite según el léxico (cuando vuelve a
  detectar crisis).

## Bocetos (paso A)

Persona mayor · Mi familia (un familiar autorizado):

```
┌──────────────────────────────────┐
│ Lucía · hija · Recibe avisos      │
│ [ 📞 Llamar a Lucía ]             │
│ [ 💬 Pedir a Lucía que me llame ] │
└──────────────────────────────────┘
¿Le pido a Lucía que le llame?  [ Sí, pedirlo ]  [ No ]
Listo, le avisé a Lucía que le llame.
```

Cualquier vista con datos: deslizar hacia abajo muestra el indicador de carga y vuelve a pedir los datos.

## Riesgos

- #57 relaja la regla 10: un número real quedaría en la base y viajaría sin cifrar por la red local (#49).
- #58 es contenido de crisis: citado y aprobado, pero sin validación de especialistas (#2).

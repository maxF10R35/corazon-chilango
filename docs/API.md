# API de Corazón Chilango

> Generado con `docker compose run --rm -T api python -m scripts.generar_api_md > docs/API.md`.
> No se edita a mano: los ejemplos son respuestas reales de la API con la semilla ficticia. El reloj
> simulado empieza el lunes 23/11/2026 a las 09:00 (CDMX) y el recorrido lo adelanta como en el escenario 2.

## Convenciones

- **Autenticación simulada**: cada llamada lleva `X-Demo-User: <id>` con un usuario de `GET /auth/demo`.
  Sin encabezado responde 401; con un permiso que no corresponde, 403 con `detail` en español.
- **La API devuelve datos, no frases**: la app arma los textos con `app/src/copy/es-MX.ts`. La excepción es
  la conversación, cuyas respuestas salen del guion aprobado (`conversacion_guion.json`).
- **Privacidad**: el texto de un turno entra en `POST /sesiones/{id}/turno` y no sale de ahí; no se guarda ni
  regresa en respuestas ni en errores (los 422 no incluyen `input`). En `POST /sesiones/{id}/turno-voz` el
  audio se manda al servicio de voz y se descarta; lo que se entendió regresa solo a la persona que habló.
  En este documento la transcripción del ejemplo es simulada (el recorrido no usa el servicio de voz).
- **Voz de Cochi**: `POST /voz/cochi` devuelve un enlace temporal; el MP3 vive solo en la memoria de la API
  y vence a los 2 minutos. El texto no se guarda ni se registra. En los ejemplos, el audio es simulado.
- **Fechas** en ISO 8601 con zona de CDMX (`-06:00`). `segundos_restantes` usa el reloj simulado.
- **Errores**: 403 sin permiso, 404 no existe, 409 el estado no lo permite (p. ej. transición inválida),
  422 datos incompletos.
- Las listas de registros de los ejemplos se recortan a 3.

## Índice

| Método | Ruta | Quién la usa |
|---|---|---|
| `GET` | `/health` | Cualquiera (sin encabezado) |
| `GET` | `/auth/demo` | Pantalla de entrada (sin encabezado) |
| `POST` | `/sesiones/iniciar` | Persona mayor |
| `POST` | `/sesiones/{sesion_id}/turno` | Persona mayor (solo su plática) |
| `POST` | `/sesiones/{sesion_id}/terminar` | Persona mayor (solo su plática) |
| `POST` | `/sesiones/{sesion_id}/turno-voz` | Persona mayor (solo su plática; el audio va al servicio de voz y se descarta) |
| `GET` | `/voz/estado` | Cualquiera (sin encabezado): la app pregunta si hay micrófono y voz de Cochi |
| `POST` | `/voz/cochi` | Cualquier usuario de la demo (lo que la app va a leer en voz alta) |
| `GET` | `/voz/audio/{audio_id}` | El reproductor de la app (sin encabezado; el id es aleatorio y vence en 2 min) |
| `GET` | `/personas/{persona_id}` | Persona mayor (la propia) |
| `PUT` | `/personas/{persona_id}/pausa` | Persona mayor |
| `GET` | `/personas/{persona_id}/consentimientos` | Persona mayor |
| `PUT` | `/personas/{persona_id}/consentimientos/{tipo}` | Persona mayor (nadie más cambia un consentimiento) |
| `PUT` | `/personas/{persona_id}/contacto-dificil` | Persona mayor (familiar autorizado, o Coordinación con su aviso vigente) |
| `PUT` | `/personas/{persona_id}/domicilio-emergencia` | Persona mayor (con el permiso `domicilio_emergencia` vigente) |
| `GET` | `/personas/{persona_id}/vinculos` | Persona mayor (con el teléfono de sus familiares autorizados, P22) · Familiar principal (Contactos, sin teléfonos) |
| `POST` | `/personas/{persona_id}/pedir-llamada` | Persona mayor: «Pedir a {nombre} que me llame» (R1 nivel 1, solo a un familiar autorizado, P22) |
| `PUT` | `/personas/{persona_id}/vinculos/{familiar_id}` | Persona mayor |
| `POST` | `/personas/{persona_id}/solicitudes` | Familiar sin vínculo (o con vínculo revocado) |
| `POST` | `/personas/{persona_id}/contactos` | Familiar principal · Persona mayor sin ningún familiar (caso C) |
| `PUT` | `/personas/{persona_id}/contactos/{familiar_id}/telefono` | P24 · Familiar principal: corrige el teléfono de un contacto que aún no tiene cuenta |
| `POST` | `/personas/{persona_id}/solicitudes-contacto` | Persona mayor (pide a su principal que agregue a alguien: R5) |
| `DELETE` | `/personas/{persona_id}/historial` | Persona mayor (borra las señales de sus pláticas) |
| `GET` | `/personas/{persona_id}/medicamentos` | Persona mayor · Familiar principal con el permiso `medicamentos` |
| `POST` | `/personas/{persona_id}/medicamentos` | La persona (queda activo) o su familiar principal con el permiso de recordatorios (queda propuesto) |
| `PUT` | `/personas/{persona_id}/medicamentos/{medicamento_id}` | La persona: cambia la hora |
| `DELETE` | `/personas/{persona_id}/medicamentos/{medicamento_id}` | La persona: lo quita (sus tomas pasadas se conservan) |
| `POST` | `/personas/{persona_id}/medicamentos/{medicamento_id}/confirmar` | La persona: confirma lo que propuso su familiar principal |
| `POST` | `/personas/{persona_id}/medicamentos/{medicamento_id}/rechazar` | La persona: rechaza lo que propuso su familiar principal |
| `POST` | `/personas/{persona_id}/medicamentos/{medicamento_id}/tomas` | Persona mayor |
| `POST` | `/personas/{persona_id}/apoyo-humano` | Familiar principal (con alerta abierta y permiso de escalamiento; solo la recibe Coordinación) |
| `GET` | `/personas/{persona_id}/senales` | Persona mayor |
| `PUT` | `/personas/{persona_id}/senales/{sesion_id}/no-era-asi` | Persona mayor |
| `GET` | `/personas/{persona_id}/ficha` | Persona mayor · Familiar principal |
| `POST` | `/personas/{persona_id}/ficha` | Persona mayor (queda `confirmado`; cualquiera de los 8 campos) · Familiar principal (queda `propuesto`, P20) |
| `PUT` | `/personas/{persona_id}/ficha/{rasgo_id}` | Familiar principal (queda `editado`) |
| `DELETE` | `/personas/{persona_id}/ficha/{rasgo_id}` | Persona mayor |
| `POST` | `/personas/{persona_id}/ficha/{rasgo_id}/{decision}` | Persona mayor (`confirmar` o `rechazar`) · Familiar principal (`descartar` lo propuesto) |
| `POST` | `/contactos/activar` | Contacto nuevo (sin encabezado, con el token del correo simulado) |
| `GET` | `/familiar/personas` | Familiar |
| `GET` | `/familiar/invitaciones` | P24 · Familiar: quién lo agregó como contacto y espera que acepte (el contacto ya existía) |
| `POST` | `/familiar/invitaciones/{persona_id}` | P24 · Familiar: acepta o no ser contacto de esa persona (luego ella lo autoriza) |
| `GET` | `/alertas` | Familiar · Coordinación · Persona mayor (las suyas) |
| `GET` | `/alertas/{alerta_id}` | Quien recibió la alerta · Coordinación en Pendiente · Persona mayor |
| `POST` | `/alertas/{alerta_id}/abrir` | Familiar que la tiene asignada (Notificada → En revisión) |
| `POST` | `/alertas/{alerta_id}/accion` | Familiar que la recibió · Coordinación en Pendiente (`llamo_911` solo en nivel 4) |
| `GET` | `/coordinacion` | Coordinación (su horario de cobertura con el reloj simulado) |
| `GET` | `/coordinacion/indicadores` | P24 · Coordinación: atendidas en plazo, tiempo medio de cierre y alertas que le llegan, por nivel y semana; agregados, sin nombres, con un mínimo de 5 alertas |
| `GET` | `/mis/tendencia/{persona_id}` | Familiar principal · Persona mayor (la suya) |
| `GET` | `/mis/continuidad/{persona_id}` | Familiar principal · Persona mayor (la suya) |
| `GET` | `/mis/linea-base/{persona_id}` | Familiar principal · Persona mayor (la suya) |
| `GET` | `/mis/evolucion/{persona_id}` | Familiar principal · Persona mayor (la suya) |
| `GET` | `/mis/senales/{persona_id}` | Familiar principal o la propia persona (panel: señal de cada día, 14 o 28 días) |
| `GET` | `/mis/continuidad-semanal/{persona_id}` | Familiar principal o la propia persona (panel: días con plática por semana) |
| `GET` | `/mis/eventos/{persona_id}` | Solo el familiar principal (sin texto de pláticas ni notas) |
| `GET` | `/mis/pendientes` | Familiar · Coordinación (alertas donde es responsable) |
| `GET` | `/demo/usuarios` | Panel de demo (sin encabezado) |
| `POST` | `/demo/reset` | Panel de demo |
| `GET` | `/demo/reloj` | Panel de demo |
| `POST` | `/demo/reloj` | Panel de demo |
| `POST` | `/demo/reloj/proximo-vencimiento` | Panel de demo |
| `GET` | `/demo/bitacora` | Panel de demo |
| `GET` | `/demo/enlaces` | Panel de demo |
| `POST` | `/admin/entrar` | Administración (sin encabezado, con la contraseña; cada 3 fallos: 5 min, luego 10 min, luego 1 h) |
| `POST` | `/admin/salir` | Administración (cierra su sesión) |
| `GET` | `/admin` | Administración: servicios, interruptores, usuarios, uso de la IA y parámetros (solo números) |
| `PUT` | `/admin/interruptores/{clave}` | Administración: IA para todos desde la siguiente plática |
| `POST` | `/admin/probar-ia` | Administración: una llamada mínima a Claude (cuenta para el tope) |

## Sistema y entrada

### `GET /health`

**Quién la usa:** Cualquiera (sin encabezado)

Ejemplo: `GET /health` · `(sin encabezado)`

Respuesta `200`:

```json
{
  "status": "ok",
  "app": "Corazón Chilango",
  "modo": "demo"
}
```

### `GET /auth/demo`

**Quién la usa:** Pantalla de entrada (sin encabezado)

Ejemplo: `GET /auth/demo` · `(sin encabezado)`

Respuesta `200`:

```json
[
  {
    "id": "P-0012",
    "rol": "persona_mayor",
    "etiqueta": "Doña Carmen (persona mayor)"
  },
  {
    "id": "P-0007",
    "rol": "persona_mayor",
    "etiqueta": "Don Luis (persona mayor)"
  },
  {
    "id": "P-0021",
    "rol": "persona_mayor",
    "etiqueta": "Doña Rosa (persona mayor, permiso vencido)"
  },
  "… 12 más"
]
```

## Conversación con Cochi

### `POST /sesiones/iniciar`

**Quién la usa:** Persona mayor

Ejemplo: `POST /sesiones/iniciar` · `X-Demo-User: P-0007`

Respuesta `200`:

```json
{
  "sesion_id": "<id temporal de la plática>",
  "saludo": "¡Buenos días, Luis! Qué gusto escucharle. ¿Cómo amaneció hoy?",
  "consentimiento": true,
  "esperando_confirmacion": false,
  "frases_sugeridas": [
    "Amanecí tranquila, salí a caminar al jardín.",
    "Me siento solo, nadie me visita.",
    "Avísale a mi hija que me hable.",
    "Dile al Chava que me llame en estos días.",
    "También quisiera que mi nieta Fer me hablara.",
    "Me acordé de cuando bailaba con mi esposo.",
    "Ya no quiero compartir mis datos.",
    "Quiero agregar a alguien a mi lista.",
    "Hasta luego, Cochi."
  ],
  "ia_cochi": false,
  "ia_clasificador": false
}
```

### `POST /sesiones/{sesion_id}/turno`

**Quién la usa:** Persona mayor (solo su plática)

Ejemplo: `POST /sesiones/<id temporal de la plática>/turno` · `X-Demo-User: P-0007`

Cuerpo:

```json
{
  "texto": "Me siento solo, nadie me visita."
}
```

Respuesta `200`:

```json
{
  "respuesta": "Entiendo, sentirse así es difícil. ¿Con quién le gustaría platicar esta semana?",
  "modo_crisis": false,
  "nivel_crisis": "ninguno",
  "banner": null,
  "esperando_confirmacion": false
}
```

### `POST /sesiones/{sesion_id}/terminar`

**Quién la usa:** Persona mayor (solo su plática)

Ejemplo: `POST /sesiones/<id temporal de la plática>/terminar` · `X-Demo-User: P-0007`

Respuesta `200`:

```json
{
  "cierre": "Fue un gusto platicar con usted, Luis. Guardé solo cómo se sintió hoy, no lo que me contó. Aquí estoy cuando quiera platicar.",
  "guardada": true,
  "modo_crisis": false,
  "banner": {
    "regla": "R2",
    "para": "familiar",
    "nombre": "Ana"
  }
}
```

### `POST /sesiones/{sesion_id}/turno-voz`

**Quién la usa:** Persona mayor (solo su plática; el audio va al servicio de voz y se descarta)

Ejemplo: `POST /sesiones/<id temporal de la plática>/turno-voz` · `X-Demo-User: P-0031`

Cuerpo: la grabación tal cual (`Content-Type: audio/webm`). En el ejemplo se entendió:
«Dile al Chava que me llame en estos días.»

Respuesta `200`:

```json
{
  "transcripcion": "Dile al Chava que me llame en estos días.",
  "respuesta": "Listo, Frank: le aviso a Salvador que le gustaría que le llamara. Solo le digo eso, no lo que platicamos.",
  "modo_crisis": false,
  "nivel_crisis": "ninguno",
  "banner": {
    "regla": "R1",
    "para": "familiar",
    "nombre": "Salvador"
  },
  "esperando_confirmacion": false
}
```

### `GET /voz/estado`

**Quién la usa:** Cualquiera (sin encabezado): la app pregunta si hay micrófono y voz de Cochi

Ejemplo: `GET /voz/estado` · `(sin encabezado)`

Respuesta `200`:

```json
{
  "voz_a_texto": true,
  "voz_de_cochi": true,
  "voces": [
    "dora",
    "alex"
  ]
}
```

### `POST /voz/cochi`

**Quién la usa:** Cualquier usuario de la demo (lo que la app va a leer en voz alta)

Ejemplo: `POST /voz/cochi` · `X-Demo-User: P-0031`

Cuerpo:

```json
{
  "texto": "Listo, Frank: le aviso a Salvador que le gustaría que le llamara.",
  "voz": "alex"
}
```

Respuesta `200`:

```json
{
  "audio": "/voz/audio/<id temporal del audio>",
  "duracion_s": 2.4
}
```

### `GET /voz/audio/{audio_id}`

**Quién la usa:** El reproductor de la app (sin encabezado; el id es aleatorio y vence en 2 min)

Ejemplo: `GET /voz/audio/<id temporal del audio>` · `(sin encabezado)`

Respuesta `200`:

```json
"<audio/mpeg, 1024 bytes>"
```

## Persona mayor y su red

### `GET /personas/{persona_id}`

**Quién la usa:** Persona mayor (la propia)

Ejemplo: `GET /personas/P-0012` · `X-Demo-User: P-0012`

Respuesta `200`:

```json
{
  "id": "P-0012",
  "nombre": "Carmen",
  "nombre_pila": "Carmen",
  "permisos_activos": [
    "compartir_familiar",
    "medicamentos",
    "escalamiento_coordinacion",
    "aviso_en_crisis"
  ],
  "proximo_recordatorio": {
    "medicamento_id": 2,
    "medicamento": "Pastilla de la presión",
    "hora": "08:00",
    "cuando": "2026-11-24T08:00:00-06:00",
    "es_hoy": false,
    "confirmada": false
  },
  "pausa_hasta": null,
  "configuracion_pendiente": false,
  "contacto_dificil": null,
  "domicilio_emergencia": null
}
```

### `PUT /personas/{persona_id}/pausa`

**Quién la usa:** Persona mayor

Ejemplo: `PUT /personas/P-0012/pausa` · `X-Demo-User: P-0012`

Cuerpo:

```json
{
  "hasta": "2026-11-28T20:00:00-06:00"
}
```

Respuesta `200`:

```json
{
  "pausa_hasta": "2026-11-28T20:00:00-06:00"
}
```

### `GET /personas/{persona_id}/consentimientos`

**Quién la usa:** Persona mayor

Ejemplo: `GET /personas/P-0012/consentimientos` · `X-Demo-User: P-0012`

Respuesta `200`:

```json
[
  {
    "tipo": "compartir_familiar",
    "vigente": true,
    "otorgado_en": "2026-10-14T09:00:00-06:00",
    "vence_en": "2027-10-14T09:00:00-06:00",
    "revocado_en": null
  },
  {
    "tipo": "medicamentos",
    "vigente": true,
    "otorgado_en": "2026-10-14T09:00:00-06:00",
    "vence_en": "2027-10-14T09:00:00-06:00",
    "revocado_en": null
  },
  {
    "tipo": "ubicacion",
    "vigente": false,
    "otorgado_en": null,
    "vence_en": null,
    "revocado_en": null
  },
  "… 3 más"
]
```

### `PUT /personas/{persona_id}/consentimientos/{tipo}`

**Quién la usa:** Persona mayor (nadie más cambia un consentimiento)

Ejemplo: `PUT /personas/P-0021/consentimientos/compartir_familiar` · `X-Demo-User: P-0021`

Cuerpo:

```json
{
  "vigente": true
}
```

Respuesta `200`:

```json
{
  "tipo": "compartir_familiar",
  "vigente": true,
  "otorgado_en": "2026-11-23T20:00:00-06:00",
  "vence_en": "2027-11-23T20:00:00-06:00",
  "revocado_en": null
}
```

### `PUT /personas/{persona_id}/contacto-dificil`

**Quién la usa:** Persona mayor (familiar autorizado, o Coordinación con su aviso vigente)

Ejemplo: `PUT /personas/P-0044/contacto-dificil` · `X-Demo-User: P-0044`

Cuerpo:

```json
{
  "tipo": "coordinacion"
}
```

Respuesta `200`:

```json
{
  "tipo": "coordinacion",
  "id": "C-COY01",
  "nombre_pila": null
}
```

### `PUT /personas/{persona_id}/domicilio-emergencia`

**Quién la usa:** Persona mayor (con el permiso `domicilio_emergencia` vigente)

Ejemplo: `PUT /personas/P-0044/domicilio-emergencia` · `X-Demo-User: P-0044`

Cuerpo:

```json
{
  "domicilio": "Calle Ficticia 44, Col. Ejemplo, Coyoacán (dato ficticio)"
}
```

Respuesta `200`:

```json
{
  "domicilio_emergencia": "Calle Ficticia 44, Col. Ejemplo, Coyoacán (dato ficticio)"
}
```

### `GET /personas/{persona_id}/vinculos`

**Quién la usa:** Persona mayor (con el teléfono de sus familiares autorizados, P22) · Familiar principal (Contactos, sin teléfonos)

Ejemplo: `GET /personas/P-0007/vinculos` · `X-Demo-User: P-0007`

Respuesta `200`:

```json
[
  {
    "familiar_id": "F-ANA",
    "nombre_pila": "Ana",
    "parentesco": "hija",
    "estado": "autorizado",
    "orden": 1,
    "alta_por": "persona",
    "telefono": "5500000201"
  },
  {
    "familiar_id": "F-MARCO",
    "nombre_pila": "Marco",
    "parentesco": "vecino de confianza",
    "estado": "autorizado",
    "orden": 2,
    "alta_por": "persona",
    "telefono": "5500000202"
  },
  {
    "familiar_id": "F-ROBERTO",
    "nombre_pila": "Roberto",
    "parentesco": "sobrino",
    "estado": "solicitud_pendiente",
    "orden": null,
    "alta_por": "persona",
    "telefono": null
  }
]
```

### `POST /personas/{persona_id}/pedir-llamada`

**Quién la usa:** Persona mayor: «Pedir a {nombre} que me llame» (R1 nivel 1, solo a un familiar autorizado, P22)

Ejemplo: `POST /personas/P-0012/pedir-llamada` · `X-Demo-User: P-0012`

Cuerpo:

```json
{
  "familiar_id": "F-LUCIA"
}
```

Respuesta `201`:

```json
{
  "alerta_id": 4,
  "familiar": "Lucía",
  "avisado": true
}
```

### `PUT /personas/{persona_id}/vinculos/{familiar_id}`

**Quién la usa:** Persona mayor

Ejemplo: `PUT /personas/P-0007/vinculos/F-ROBERTO` · `X-Demo-User: P-0007`

Cuerpo:

```json
{
  "decision": "aprobar"
}
```

Respuesta `200`:

```json
{
  "familiar_id": "F-ROBERTO",
  "estado": "autorizado",
  "orden": 3
}
```

### `POST /personas/{persona_id}/solicitudes`

**Quién la usa:** Familiar sin vínculo (o con vínculo revocado)

Ejemplo: `POST /personas/P-0012/solicitudes` · `X-Demo-User: F-ELENA`

Cuerpo:

```json
{
  "parentesco": "sobrina"
}
```

Respuesta `201`:

```json
{
  "persona_id": "P-0012",
  "estado": "solicitud_pendiente"
}
```

### `POST /personas/{persona_id}/contactos`

**Quién la usa:** Familiar principal · Persona mayor sin ningún familiar (caso C)

Ejemplo: `POST /personas/P-0031/contactos` · `X-Demo-User: F-SALVADOR`

Cuerpo:

```json
{
  "nombre_pila": "Fer",
  "parentesco": "nieta",
  "telefono": "5500000403",
  "correo": "fer@ejemplo.com",
  "apodos": [
    "Fer"
  ]
}
```

Respuesta `201`:

```json
{
  "familiar_id": "F-EJEMPLO1",
  "estado": "invitado"
}
```

### `PUT /personas/{persona_id}/contactos/{familiar_id}/telefono`

**Quién la usa:** P24 · Familiar principal: corrige el teléfono de un contacto que aún no tiene cuenta

Ejemplo: `PUT /personas/P-0031/contactos/F-EJEMPLO1/telefono` · `X-Demo-User: F-SALVADOR`

Cuerpo:

```json
{
  "telefono": "5500000405"
}
```

Respuesta `200`:

```json
{
  "familiar_id": "F-EJEMPLO1",
  "cambiado": true
}
```

### `POST /personas/{persona_id}/solicitudes-contacto`

**Quién la usa:** Persona mayor (pide a su principal que agregue a alguien: R5)

Ejemplo: `POST /personas/P-0031/solicitudes-contacto` · `X-Demo-User: P-0031`

Cuerpo:

```json
{
  "nombre": "Fer"
}
```

Respuesta `201`:

```json
{
  "alerta_id": 3,
  "principal": "Salvador"
}
```

### `DELETE /personas/{persona_id}/historial`

**Quién la usa:** Persona mayor (borra las señales de sus pláticas)

Ejemplo: `DELETE /personas/P-0012/historial` · `X-Demo-User: P-0012`

Respuesta `200`:

```json
{
  "sesiones_borradas": 19
}
```

### `GET /personas/{persona_id}/medicamentos`

**Quién la usa:** Persona mayor · Familiar principal con el permiso `medicamentos`

Ejemplo: `GET /personas/P-0012/medicamentos` · `X-Demo-User: F-LUCIA`

Respuesta `200`:

```json
{
  "medicamentos": [
    {
      "id": 2,
      "nombre": "Pastilla de la presión",
      "hora": "08:00",
      "activo": true,
      "estado": "activo",
      "propuesto_por": null
    },
    {
      "id": 1,
      "nombre": "Calcio",
      "hora": "19:30",
      "activo": true,
      "estado": "activo",
      "propuesto_por": null
    }
  ],
  "hoy": {
    "confirmadas": 0,
    "programadas": 2
  }
}
```

### `POST /personas/{persona_id}/medicamentos`

**Quién la usa:** La persona (queda activo) o su familiar principal con el permiso de recordatorios (queda propuesto)

Ejemplo: `POST /personas/P-0012/medicamentos` · `X-Demo-User: P-0012`

Cuerpo:

```json
{
  "nombre": "Vitamina D",
  "hora": "13:00"
}
```

Respuesta `201`:

```json
{
  "id": 4,
  "nombre": "Vitamina D",
  "hora": "13:00",
  "activo": true,
  "estado": "activo",
  "propuesto_por": null
}
```

### `PUT /personas/{persona_id}/medicamentos/{medicamento_id}`

**Quién la usa:** La persona: cambia la hora

Ejemplo: `PUT /personas/P-0012/medicamentos/4` · `X-Demo-User: P-0012`

Cuerpo:

```json
{
  "hora": "13:30"
}
```

Respuesta `200`:

```json
{
  "id": 4,
  "nombre": "Vitamina D",
  "hora": "13:30",
  "activo": true,
  "estado": "activo",
  "propuesto_por": null
}
```

### `DELETE /personas/{persona_id}/medicamentos/{medicamento_id}`

**Quién la usa:** La persona: lo quita (sus tomas pasadas se conservan)

Ejemplo: `DELETE /personas/P-0012/medicamentos/4` · `X-Demo-User: P-0012`

Respuesta `200`:

```json
{
  "id": 4,
  "nombre": "Vitamina D",
  "hora": "13:30",
  "activo": false,
  "estado": "retirado",
  "propuesto_por": null
}
```

### `POST /personas/{persona_id}/medicamentos/{medicamento_id}/confirmar`

**Quién la usa:** La persona: confirma lo que propuso su familiar principal

Ejemplo: `POST /personas/P-0012/medicamentos/5/confirmar` · `X-Demo-User: P-0012`

Respuesta `200`:

```json
{
  "id": 5,
  "nombre": "Metformina",
  "hora": "14:00",
  "activo": true,
  "estado": "activo",
  "propuesto_por": "Lucía"
}
```

### `POST /personas/{persona_id}/medicamentos/{medicamento_id}/rechazar`

**Quién la usa:** La persona: rechaza lo que propuso su familiar principal

Ejemplo: `POST /personas/P-0012/medicamentos/6/rechazar` · `X-Demo-User: P-0012`

Respuesta `200`:

```json
{
  "id": 6,
  "nombre": "Omeprazol",
  "hora": "07:00",
  "activo": false,
  "estado": "rechazado",
  "propuesto_por": "Lucía"
}
```

### `POST /personas/{persona_id}/medicamentos/{medicamento_id}/tomas`

**Quién la usa:** Persona mayor

Ejemplo: `POST /personas/P-0012/medicamentos/2/tomas` · `X-Demo-User: P-0012`

Respuesta `201`:

```json
{
  "medicamento_id": 2,
  "fecha": "2026-11-23T20:00:00-06:00"
}
```

### `POST /personas/{persona_id}/apoyo-humano`

**Quién la usa:** Familiar principal (con alerta abierta y permiso de escalamiento; solo la recibe Coordinación)

Ejemplo: `POST /personas/P-0031/apoyo-humano` · `X-Demo-User: F-SALVADOR`

Respuesta `200`:

```json
{
  "id": 2,
  "persona_id": "P-0031",
  "persona_alias": "Don Frank",
  "persona_nombre_pila": "Francisco",
  "regla": "R1",
  "nivel": 1,
  "estado": "Pendiente de seguimiento humano",
  "abierta": true,
  "responsable": {
    "tipo": "coordinacion",
    "id": "C-COY01",
    "nombre": "Coordinación"
  },
  "recibieron": [
    {
      "id": "F-SALVADOR",
      "nombre": "Salvador"
    }
  ],
  "creada_en": "2026-11-23T20:00:00-06:00",
  "inicio_responsable": "2026-11-23T20:00:00-06:00",
  "vence_en": "2026-11-24T20:00:00-06:00",
  "segundos_restantes": 86400,
  "cerrada_en": null,
  "cerrada_por": null,
  "motivo_cierre": null,
  "acciones_permitidas": [
    "llame",
    "visite",
    "descarte",
    "no_puedo_atender",
    "intento_contacto"
  ],
  "contacto_solicitado": null,
  "telefono": "5500000031"
}
```

### `GET /personas/{persona_id}/senales`

**Quién la usa:** Persona mayor

Ejemplo: `GET /personas/P-0012/senales` · `X-Demo-User: P-0012`

Respuesta `200`:

```json
[
  {
    "sesion_id": 19,
    "fecha": "2026-11-22T10:05:00-06:00",
    "senal": "tranquilidad",
    "confianza": "media",
    "mostrar_como": "senal",
    "corregida_por_persona": false
  },
  {
    "sesion_id": 18,
    "fecha": "2026-11-20T16:20:00-06:00",
    "senal": "tristeza",
    "confianza": "baja",
    "mostrar_como": "inconcluso",
    "corregida_por_persona": false
  },
  {
    "sesion_id": 17,
    "fecha": "2026-11-19T09:40:00-06:00",
    "senal": "nostalgia",
    "confianza": "media",
    "mostrar_como": "senal",
    "corregida_por_persona": false
  },
  "… 16 más"
]
```

### `PUT /personas/{persona_id}/senales/{sesion_id}/no-era-asi`

**Quién la usa:** Persona mayor

Ejemplo: `PUT /personas/P-0012/senales/19/no-era-asi` · `X-Demo-User: P-0012`

Respuesta `200`:

```json
{
  "sesion_id": 19,
  "corregida_por_persona": true
}
```

### `GET /personas/{persona_id}/ficha`

**Quién la usa:** Persona mayor · Familiar principal

Ejemplo: `GET /personas/P-0031/ficha` · `X-Demo-User: F-SALVADOR`

Respuesta `200`:

```json
[
  {
    "id": 1,
    "campo": "nombre_preferido",
    "valor": "Frank",
    "origen": "formulario",
    "estado": "confirmado",
    "editado_por": null,
    "confirmado_en": "2026-11-23T09:00:00-06:00"
  },
  {
    "id": 2,
    "campo": "trato",
    "valor": "usted",
    "origen": "formulario",
    "estado": "confirmado",
    "editado_por": null,
    "confirmado_en": "2026-11-23T09:00:00-06:00"
  },
  {
    "id": 3,
    "campo": "preferencias",
    "valor": "espera mi confirmación antes de avisar",
    "origen": "ia_primera_sesion",
    "estado": "confirmado",
    "editado_por": null,
    "confirmado_en": "2026-11-23T09:00:00-06:00"
  },
  "… 4 más"
]
```

### `POST /personas/{persona_id}/ficha`

**Quién la usa:** Persona mayor (queda `confirmado`; cualquiera de los 8 campos) · Familiar principal (queda `propuesto`, P20)

Ejemplo: `POST /personas/P-0044/ficha` · `X-Demo-User: P-0044`

Cuerpo:

```json
{
  "campo": "nombre_preferido",
  "valor": "Chelo"
}
```

Respuesta `201`:

```json
{
  "id": 8,
  "campo": "nombre_preferido",
  "valor": "Chelo",
  "origen": "formulario",
  "estado": "confirmado",
  "editado_por": null,
  "confirmado_en": "2026-11-23T20:00:00-06:00"
}
```

### `PUT /personas/{persona_id}/ficha/{rasgo_id}`

**Quién la usa:** Familiar principal (queda `editado`)

Ejemplo: `PUT /personas/P-0031/ficha/6` · `X-Demo-User: F-SALVADOR`

Cuerpo:

```json
{
  "valor": "le gusta bromear y que le hablen derecho"
}
```

Respuesta `200`:

```json
{
  "id": 6,
  "campo": "estilo",
  "valor": "le gusta bromear y que le hablen derecho",
  "origen": "ia_primera_sesion",
  "estado": "editado",
  "editado_por": "F-SALVADOR",
  "confirmado_en": null
}
```

### `DELETE /personas/{persona_id}/ficha/{rasgo_id}`

**Quién la usa:** Persona mayor

Ejemplo: `DELETE /personas/P-0031/ficha/5` · `X-Demo-User: P-0031`

Respuesta `204` sin cuerpo.

### `POST /personas/{persona_id}/ficha/{rasgo_id}/{decision}`

**Quién la usa:** Persona mayor (`confirmar` o `rechazar`) · Familiar principal (`descartar` lo propuesto)

Ejemplo: `POST /personas/P-0031/ficha/6/confirmar` · `X-Demo-User: P-0031`

Respuesta `200`:

```json
{
  "id": 6,
  "campo": "estilo",
  "valor": "le gusta bromear y que le hablen derecho",
  "origen": "ia_primera_sesion",
  "estado": "confirmado",
  "editado_por": "F-SALVADOR",
  "confirmado_en": "2026-11-23T20:00:00-06:00"
}
```

### `POST /contactos/activar`

**Quién la usa:** Contacto nuevo (sin encabezado, con el token del correo simulado)

Ejemplo: `POST /contactos/activar` · `(sin encabezado)`

Cuerpo:

```json
{
  "token": "<token>"
}
```

Respuesta `200`:

```json
{
  "familiar_id": "F-EJEMPLO1",
  "estado": "aceptado"
}
```

## Familiar

### `GET /familiar/personas`

**Quién la usa:** Familiar

Ejemplo: `GET /familiar/personas` · `X-Demo-User: F-LUCIA`

Respuesta `200`:

```json
[
  {
    "persona_id": "P-0012",
    "alias": "Doña Carmen",
    "nombre_pila": "Carmen",
    "parentesco": "hija",
    "estado_vinculo": "autorizado",
    "orden": 1,
    "principal": true,
    "aviso": null,
    "telefono": "5500000012",
    "esperando": false
  }
]
```

### `GET /familiar/invitaciones`

**Quién la usa:** P24 · Familiar: quién lo agregó como contacto y espera que acepte (el contacto ya existía)

Ejemplo: `GET /familiar/invitaciones` · `X-Demo-User: F-LUCIA`

Respuesta `200`:

```json
[
  {
    "persona_id": "P-0044",
    "nombre_pila": "Consuelo",
    "parentesco": "vecina"
  }
]
```

### `POST /familiar/invitaciones/{persona_id}`

**Quién la usa:** P24 · Familiar: acepta o no ser contacto de esa persona (luego ella lo autoriza)

Ejemplo: `POST /familiar/invitaciones/P-0044` · `X-Demo-User: F-LUCIA`

Cuerpo:

```json
{
  "acepta": true
}
```

Respuesta `200`:

```json
{
  "persona_id": "P-0044",
  "estado": "aceptado"
}
```

## Alertas

### `GET /alertas`

**Quién la usa:** Familiar · Coordinación · Persona mayor (las suyas)

Ejemplo: `GET /alertas` · `X-Demo-User: F-ANA`

Respuesta `200`:

```json
{
  "alertas": [
    {
      "id": 1,
      "persona_id": "P-0007",
      "persona_alias": "Don Luis",
      "persona_nombre_pila": "Luis",
      "regla": "R2",
      "nivel": 2,
      "estado": "Notificada",
      "abierta": true,
      "responsable": {
        "tipo": "familiar",
        "id": "F-ANA",
        "nombre": "Ana"
      },
      "recibieron": [
        {
          "id": "F-ANA",
          "nombre": "Ana"
        }
      ],
      "creada_en": "2026-11-23T09:00:00-06:00",
      "inicio_responsable": "2026-11-23T09:00:00-06:00",
      "vence_en": "2026-11-23T15:00:00-06:00",
      "segundos_restantes": 21600,
      "cerrada_en": null,
      "cerrada_por": null,
      "motivo_cierre": null,
      "acciones_permitidas": [
        "llame",
        "visite",
        "descarte",
        "no_puedo_atender",
        "intento_contacto",
        "abrir"
      ],
      "contacto_solicitado": null,
      "telefono": "5500000007"
    }
  ]
}
```

### `GET /alertas/{alerta_id}`

**Quién la usa:** Quien recibió la alerta · Coordinación en Pendiente · Persona mayor

Ejemplo: `GET /alertas/1` · `X-Demo-User: F-ANA`

Respuesta `200`:

```json
{
  "id": 1,
  "persona_id": "P-0007",
  "persona_alias": "Don Luis",
  "persona_nombre_pila": "Luis",
  "regla": "R2",
  "nivel": 2,
  "estado": "En revisión",
  "abierta": true,
  "responsable": {
    "tipo": "familiar",
    "id": "F-ANA",
    "nombre": "Ana"
  },
  "recibieron": [
    {
      "id": "F-ANA",
      "nombre": "Ana"
    }
  ],
  "creada_en": "2026-11-23T09:00:00-06:00",
  "inicio_responsable": "2026-11-23T09:00:00-06:00",
  "vence_en": "2026-11-23T15:00:00-06:00",
  "segundos_restantes": 21600,
  "cerrada_en": null,
  "cerrada_por": null,
  "motivo_cierre": null,
  "acciones_permitidas": [
    "llame",
    "visite",
    "descarte",
    "no_puedo_atender",
    "intento_contacto"
  ],
  "contacto_solicitado": null,
  "telefono": "5500000007",
  "eventos": [
    {
      "fecha": "2026-11-23T09:00:00-06:00",
      "de_estado": null,
      "a_estado": "Nueva",
      "actor_id": "sistema",
      "actor_tipo": "sistema",
      "actor_nombre": null,
      "motivo": "Regla R2"
    },
    {
      "fecha": "2026-11-23T09:00:00-06:00",
      "de_estado": "Nueva",
      "a_estado": "Notificada",
      "actor_id": "sistema",
      "actor_tipo": "sistema",
      "actor_nombre": null,
      "motivo": null
    },
    {
      "fecha": "2026-11-23T09:00:00-06:00",
      "de_estado": "Notificada",
      "a_estado": "En revisión",
      "actor_id": "F-ANA",
      "actor_tipo": "familiar",
      "actor_nombre": "Ana",
      "motivo": null
    }
  ],
  "acciones": []
}
```

### `POST /alertas/{alerta_id}/abrir`

**Quién la usa:** Familiar que la tiene asignada (Notificada → En revisión)

Ejemplo: `POST /alertas/1/abrir` · `X-Demo-User: F-ANA`

Respuesta `200`:

```json
{
  "id": 1,
  "persona_id": "P-0007",
  "persona_alias": "Don Luis",
  "persona_nombre_pila": "Luis",
  "regla": "R2",
  "nivel": 2,
  "estado": "En revisión",
  "abierta": true,
  "responsable": {
    "tipo": "familiar",
    "id": "F-ANA",
    "nombre": "Ana"
  },
  "recibieron": [
    {
      "id": "F-ANA",
      "nombre": "Ana"
    }
  ],
  "creada_en": "2026-11-23T09:00:00-06:00",
  "inicio_responsable": "2026-11-23T09:00:00-06:00",
  "vence_en": "2026-11-23T15:00:00-06:00",
  "segundos_restantes": 21600,
  "cerrada_en": null,
  "cerrada_por": null,
  "motivo_cierre": null,
  "acciones_permitidas": [
    "llame",
    "visite",
    "descarte",
    "no_puedo_atender",
    "intento_contacto"
  ],
  "contacto_solicitado": null,
  "telefono": "5500000007"
}
```

### `POST /alertas/{alerta_id}/accion`

**Quién la usa:** Familiar que la recibió · Coordinación en Pendiente (`llamo_911` solo en nivel 4)

Ejemplo: `POST /alertas/1/accion` · `X-Demo-User: C-COY01`

Cuerpo:

```json
{
  "tipo": "llame",
  "nota": "Llamé a Don Luis; está bien y su hija lo visita el sábado."
}
```

Respuesta `201`:

```json
{
  "id": 1,
  "persona_id": "P-0007",
  "persona_alias": "Don Luis",
  "persona_nombre_pila": "Luis",
  "regla": "R2",
  "nivel": 2,
  "estado": "Atendida",
  "abierta": false,
  "responsable": {
    "tipo": "coordinacion",
    "id": "C-COY01",
    "nombre": "Coordinación"
  },
  "recibieron": [
    {
      "id": "F-ANA",
      "nombre": "Ana"
    },
    {
      "id": "F-MARCO",
      "nombre": "Marco"
    }
  ],
  "creada_en": "2026-11-23T09:00:00-06:00",
  "inicio_responsable": "2026-11-23T20:00:00-06:00",
  "vence_en": null,
  "segundos_restantes": null,
  "cerrada_en": "2026-11-23T20:00:00-06:00",
  "cerrada_por": "C-COY01",
  "motivo_cierre": "Llamé a Don Luis; está bien y su hija lo visita el sábado.",
  "acciones_permitidas": [],
  "contacto_solicitado": null,
  "intentos": 0
}
```

## Coordinación

### `GET /coordinacion`

**Quién la usa:** Coordinación (su horario de cobertura con el reloj simulado)

Ejemplo: `GET /coordinacion` · `X-Demo-User: C-COY01`

Respuesta `200`:

```json
{
  "id": "C-COY01",
  "nombre": "Coordinación CC",
  "horario": [
    {
      "dia": 1,
      "desde": "09:00",
      "hasta": "18:00"
    },
    {
      "dia": 2,
      "desde": "09:00",
      "hasta": "18:00"
    },
    {
      "dia": 3,
      "desde": "09:00",
      "hasta": "18:00"
    },
    "… 4 más"
  ],
  "en_horario": false,
  "abre_en": "2026-11-24T09:00:00-06:00"
}
```

### `GET /coordinacion/indicadores`

**Quién la usa:** P24 · Coordinación: atendidas en plazo, tiempo medio de cierre y alertas que le llegan, por nivel y semana; agregados, sin nombres, con un mínimo de 5 alertas

Ejemplo: `GET /coordinacion/indicadores` · `X-Demo-User: C-COY01`

Respuesta `200`:

```json
{
  "dias": 28,
  "minimo": 5,
  "atendidas_en_plazo": {
    "total": null,
    "por_nivel": {
      "1": null,
      "2": null,
      "3": null,
      "4": null
    },
    "por_semana": [
      null,
      null,
      null,
      null
    ]
  },
  "tiempo_medio_cierre_min": {
    "total": null,
    "por_nivel": {
      "1": null,
      "2": null,
      "3": null,
      "4": null
    },
    "por_semana": [
      null,
      null,
      null,
      null
    ]
  },
  "llegan_a_coordinacion": {
    "total": null,
    "por_nivel": {
      "1": null,
      "2": null,
      "3": null,
      "4": null
    },
    "por_semana": [
      null,
      null,
      null,
      null
    ]
  }
}
```

## MIS (se calcula, no se guarda)

### `GET /mis/tendencia/{persona_id}`

**Quién la usa:** Familiar principal · Persona mayor (la suya)

Ejemplo: `GET /mis/tendencia/P-0012` · `X-Demo-User: F-LUCIA`

Respuesta `200`:

```json
{
  "dias": [
    {
      "fecha": "2026-11-17",
      "senal": "tranquilidad",
      "mostrar_como": "senal"
    },
    {
      "fecha": "2026-11-18",
      "senal": "alegría",
      "mostrar_como": "senal"
    },
    {
      "fecha": "2026-11-19",
      "senal": "nostalgia",
      "mostrar_como": "senal"
    },
    "… 4 más"
  ],
  "resumen": {
    "senal": "tranquilidad",
    "dias": 2,
    "de": 7,
    "confianza": "media"
  }
}
```

### `GET /mis/continuidad/{persona_id}`

**Quién la usa:** Familiar principal · Persona mayor (la suya)

Ejemplo: `GET /mis/continuidad/P-0012` · `X-Demo-User: F-LUCIA`

Respuesta `200`:

```json
{
  "dias_con_platica": 5,
  "de": 7
}
```

### `GET /mis/linea-base/{persona_id}`

**Quién la usa:** Familiar principal · Persona mayor (la suya)

Ejemplo: `GET /mis/linea-base/P-0012` · `X-Demo-User: F-LUCIA`

Respuesta `200`:

```json
{
  "disponible": true,
  "cambios": [
    {
      "senal": "tranquilidad",
      "esta_semana": 2,
      "habitual": 4.0,
      "cambio": "menos"
    },
    {
      "senal": "alegría",
      "esta_semana": 1,
      "habitual": 2.0,
      "cambio": "menos"
    }
  ]
}
```

### `GET /mis/evolucion/{persona_id}`

**Quién la usa:** Familiar principal · Persona mayor (la suya)

Ejemplo: `GET /mis/evolucion/P-0012` · `X-Demo-User: F-LUCIA`

Respuesta `200`:

```json
{
  "ayudo": 0,
  "de": 1
}
```

### `GET /mis/senales/{persona_id}`

**Quién la usa:** Familiar principal o la propia persona (panel: señal de cada día, 14 o 28 días)

Ejemplo: `GET /mis/senales/P-0012` · `X-Demo-User: F-LUCIA`

Respuesta `200`:

```json
{
  "dias": [
    {
      "fecha": "2026-11-10",
      "senal": "tranquilidad",
      "mostrar_como": "senal"
    },
    {
      "fecha": "2026-11-11",
      "senal": "alegría",
      "mostrar_como": "senal"
    },
    {
      "fecha": "2026-11-12",
      "senal": "tranquilidad",
      "mostrar_como": "senal"
    },
    "… 11 más"
  ]
}
```

### `GET /mis/continuidad-semanal/{persona_id}`

**Quién la usa:** Familiar principal o la propia persona (panel: días con plática por semana)

Ejemplo: `GET /mis/continuidad-semanal/P-0012` · `X-Demo-User: F-LUCIA`

Respuesta `200`:

```json
{
  "semanas": [
    {
      "desde": "2026-11-10",
      "hasta": "2026-11-16",
      "dias_con_platica": 7,
      "de": 7
    },
    {
      "desde": "2026-11-17",
      "hasta": "2026-11-23",
      "dias_con_platica": 5,
      "de": 7
    }
  ]
}
```

### `GET /mis/eventos/{persona_id}`

**Quién la usa:** Solo el familiar principal (sin texto de pláticas ni notas)

Ejemplo: `GET /mis/eventos/P-0012` · `X-Demo-User: F-LUCIA`

Respuesta `200`:

```json
{
  "eventos": [
    {
      "tipo": "medicamento",
      "fecha": "2026-11-23T20:00:00-06:00",
      "medicamento": "Pastilla de la presión"
    },
    {
      "tipo": "platica",
      "fecha": "2026-11-22T10:05:00-06:00",
      "senal": "tranquilidad",
      "mostrar_como": "senal",
      "confianza": "media"
    },
    {
      "tipo": "sin_platica",
      "fecha": "2026-11-21T00:00:00-06:00",
      "dia": "2026-11-21"
    },
    "… 11 más"
  ],
  "con_medicamentos": true
}
```

### `GET /mis/pendientes`

**Quién la usa:** Familiar · Coordinación (alertas donde es responsable)

Ejemplo: `GET /mis/pendientes` · `X-Demo-User: F-ANA`

Respuesta `200`:

```json
{
  "pendientes": 1,
  "alertas": [
    1
  ]
}
```

## Panel de demo (simulado)

### `GET /demo/usuarios`

**Quién la usa:** Panel de demo (sin encabezado)

Ejemplo: `GET /demo/usuarios` · `(sin encabezado)`

Respuesta `200`:

```json
[
  {
    "id": "P-0012",
    "rol": "persona_mayor",
    "etiqueta": "Doña Carmen (persona mayor)"
  },
  {
    "id": "P-0007",
    "rol": "persona_mayor",
    "etiqueta": "Don Luis (persona mayor)"
  },
  {
    "id": "P-0021",
    "rol": "persona_mayor",
    "etiqueta": "Doña Rosa (persona mayor, permiso vencido)"
  },
  "… 12 más"
]
```

### `POST /demo/reset`

**Quién la usa:** Panel de demo

Ejemplo: `POST /demo/reset` · `X-Demo-User: DEMO`

Respuesta `200`:

```json
{
  "reloj": "2026-11-23T09:00:00-06:00",
  "conteos": {
    "personas": 5,
    "familiares": 8,
    "vinculos": 8,
    "consentimientos": 19,
    "coordinadores": 1,
    "medicamentos": 3,
    "sesiones": 26,
    "eventos_tecnicos": 1,
    "rasgos_ficha": 7
  }
}
```

### `GET /demo/reloj`

**Quién la usa:** Panel de demo

Ejemplo: `GET /demo/reloj` · `X-Demo-User: DEMO`

Respuesta `200`:

```json
{
  "ahora": "2026-11-23T20:00:00-06:00"
}
```

### `POST /demo/reloj`

**Quién la usa:** Panel de demo

Ejemplo: `POST /demo/reloj` · `X-Demo-User: DEMO`

Cuerpo:

```json
{
  "horas": 6
}
```

Respuesta `200`:

```json
{
  "ahora": "2026-11-23T15:00:00-06:00",
  "eventos_aplicados": 1
}
```

### `POST /demo/reloj/proximo-vencimiento`

**Quién la usa:** Panel de demo

Ejemplo: `POST /demo/reloj/proximo-vencimiento` · `X-Demo-User: DEMO`

Respuesta `200`:

```json
{
  "ahora": "2026-11-23T20:00:00-06:00",
  "eventos_aplicados": 1
}
```

### `GET /demo/bitacora`

**Quién la usa:** Panel de demo

Ejemplo: `GET /demo/bitacora` · `X-Demo-User: DEMO`

Respuesta `200`:

```json
{
  "alertas": [
    {
      "fecha": "2026-11-23T09:00:00-06:00",
      "alerta_id": 1,
      "persona_id": "P-0007",
      "persona_alias": "Don Luis",
      "regla": "R2",
      "de_estado": null,
      "a_estado": "Nueva",
      "actor_id": "sistema",
      "actor_tipo": "sistema",
      "actor_nombre": null,
      "motivo": "Regla R2"
    },
    {
      "fecha": "2026-11-23T09:00:00-06:00",
      "alerta_id": 1,
      "persona_id": "P-0007",
      "persona_alias": "Don Luis",
      "regla": "R2",
      "de_estado": "Nueva",
      "a_estado": "Notificada",
      "actor_id": "sistema",
      "actor_tipo": "sistema",
      "actor_nombre": null,
      "motivo": null
    },
    {
      "fecha": "2026-11-23T09:00:00-06:00",
      "alerta_id": 1,
      "persona_id": "P-0007",
      "persona_alias": "Don Luis",
      "regla": "R2",
      "de_estado": "Notificada",
      "a_estado": "En revisión",
      "actor_id": "F-ANA",
      "actor_tipo": "familiar",
      "actor_nombre": "Ana",
      "motivo": null
    },
    "… 3 más"
  ],
  "sesiones": [
    {
      "fecha": "2026-11-03T10:00:00-06:00",
      "persona_id": "P-0012",
      "persona_alias": "Doña Carmen",
      "duracion_seg": 300,
      "consentimiento_aplicado": true,
      "etiqueta": "tranquilidad",
      "confianza": "media",
      "subsenales": [],
      "senal_apertura": "tranquilidad",
      "senal_cierre": "tranquilidad",
      "hubo_malestar_fisico": false,
      "version_clasificador": "demo-reglas-0.2",
      "experimental": true,
      "corregida_por_persona": false,
      "regla_alerta": "0",
      "alerta_id": null
    },
    {
      "fecha": "2026-11-04T10:30:00-06:00",
      "persona_id": "P-0012",
      "persona_alias": "Doña Carmen",
      "duracion_seg": 315,
      "consentimiento_aplicado": true,
      "etiqueta": "alegría",
      "confianza": "media",
      "subsenales": [],
      "senal_apertura": "alegría",
      "senal_cierre": "alegría",
      "hubo_malestar_fisico": false,
      "version_clasificador": "demo-reglas-0.2",
      "experimental": true,
      "corregida_por_persona": false,
      "regla_alerta": "0",
      "alerta_id": null
    },
    {
      "fecha": "2026-11-05T09:45:00-06:00",
      "persona_id": "P-0012",
      "persona_alias": "Doña Carmen",
      "duracion_seg": 330,
      "consentimiento_aplicado": true,
      "etiqueta": "tranquilidad",
      "confianza": "media",
      "subsenales": [],
      "senal_apertura": "tranquilidad",
      "senal_cierre": "tranquilidad",
      "hubo_malestar_fisico": false,
      "version_clasificador": "demo-reglas-0.2",
      "experimental": true,
      "corregida_por_persona": false,
      "regla_alerta": "0",
      "alerta_id": null
    },
    "… 24 más"
  ],
  "tecnicos": [
    {
      "fecha": "2026-11-21T09:00:00-06:00",
      "persona_id": "P-0007",
      "persona_alias": "Don Luis",
      "tipo": "solicitud_acceso",
      "motivo": "F-ROBERTO pidió acceso"
    }
  ]
}
```

### `GET /demo/enlaces`

**Quién la usa:** Panel de demo

Ejemplo: `GET /demo/enlaces` · `X-Demo-User: DEMO`

Respuesta `200`:

```json
[
  {
    "familiar_id": "F-EJEMPLO1",
    "correo": "fer@ejemplo.com",
    "token": "<token>",
    "enlace": "/contactos/activar?token=<token>",
    "nombre_pila": "Fer",
    "parentesco": "nieta",
    "persona_alias": "Don Frank",
    "estado": "sin_usar"
  }
]
```

## Administración

### `POST /admin/entrar`

**Quién la usa:** Administración (sin encabezado, con la contraseña; cada 3 fallos: 5 min, luego 10 min, luego 1 h)

Ejemplo: `POST /admin/entrar` · `(sin encabezado)`

Cuerpo:

```json
{
  "clave": "clave-de-ejemplo"
}
```

Respuesta `200`:

```json
{
  "sesion": "<token de la sesión de administración>",
  "vence_en_s": 28800
}
```

### `POST /admin/salir`

**Quién la usa:** Administración (cierra su sesión)

Ejemplo: `POST /admin/salir` · `X-Admin-Token: <token de la sesión de administración>`

Respuesta `200`:

```json
{
  "ok": true
}
```

### `GET /admin`

**Quién la usa:** Administración: servicios, interruptores, usuarios, uso de la IA y parámetros (solo números)

Ejemplo: `GET /admin` · `X-Admin-Token: <token de la sesión de administración>`

Respuesta `200`:

```json
{
  "servicios": {
    "api": {
      "ok": true,
      "modo": "demo"
    },
    "voz": {
      "responde": true,
      "voz_a_texto": true,
      "voz_de_cochi": true,
      "voces": [
        "dora",
        "alex"
      ],
      "dispositivo": "cuda",
      "modelo_voz_a_texto": "large-v3-turbo",
      "motor_cochi": "kokoro"
    },
    "ia": {
      "clave_configurada": false,
      "modelo_cochi": "claude-sonnet-5-5",
      "modelo_clasificador": "claude-haiku-5-5",
      "ultima_respuesta": null,
      "ultimo_error": null,
      "tope_alcanzado": false
    }
  },
  "interruptores": {
    "vigentes": {
      "cochi_ia": false,
      "clasificador_ia": false
    },
    "historial": [],
    "aplica": "siguiente_platica"
  },
  "usuarios": {
    "personas_mayores": 5,
    "familiares_principales": 4,
    "demas_contactos": 4,
    "contactos_sin_autorizar": 3,
    "coordinacion": 1
  },
  "uso": {
    "dias": [
      {
        "dia": "2026-11-23",
        "turnos_ia": 0,
        "turnos_guion": 0,
        "llamadas": 0,
        "tokens_entrada": 0,
        "tokens_salida": 0,
        "usd": 0.0,
        "respaldos": 0,
        "segundos_maximo": 0.0,
        "segundos_promedio": null
      },
      {
        "dia": "2026-11-24",
        "turnos_ia": 0,
        "turnos_guion": 0,
        "llamadas": 0,
        "tokens_entrada": 0,
        "tokens_salida": 0,
        "usd": 0.0,
        "respaldos": 0,
        "segundos_maximo": 0.0,
        "segundos_promedio": null
      },
      {
        "dia": "2026-11-25",
        "turnos_ia": 0,
        "turnos_guion": 0,
        "llamadas": 0,
        "tokens_entrada": 0,
        "tokens_salida": 0,
        "usd": 0.0,
        "respaldos": 0,
        "segundos_maximo": 0.0,
        "segundos_promedio": null
      },
      "… 4 más"
    ],
    "modelos": {},
    "respaldos": {},
    "seguridad": {
      "posible_crisis": 0,
      "marca_crisis": 0,
      "crisis_por_ia": 0,
      "filtro": 0
    },
    "gasto_total_usd": 0.0,
    "tope_usd": 3.5
  },
  "parametros": {
    "r2_minimo": 3,
    "r2_ventana_dias": 5,
    "r3_dias_sin_platica": 3,
    "pausa_maxima_dias": 14,
    "tolerancia_horas": {
      "1": 24,
      "2": 6,
      "3": 1.5,
      "4": 0.25
    },
    "r5_tolerancia_horas": 72,
    "coordinacion_llama_911_tras_min": 15,
    "max_menciones_linea_vida": 2,
    "platica_inactiva_min": 30,
    "consentimiento_vigencia_dias": 365,
    "linea_base_dias": 14,
    "version_clasificador": "demo-reglas-0.2",
    "ia_modelo_cochi": "claude-sonnet-5-5",
    "ia_modelo_clasificador": "claude-haiku-5-5",
    "ia_espera_cochi_s": 8.0,
    "ia_espera_clasificador_s": 5.0,
    "ia_historial_turnos": 6,
    "ia_tope_usd": 3.5
  }
}
```

### `PUT /admin/interruptores/{clave}`

**Quién la usa:** Administración: IA para todos desde la siguiente plática

Ejemplo: `PUT /admin/interruptores/cochi_ia` · `X-Admin-Token: <token de la sesión de administración>`

Cuerpo:

```json
{
  "valor": false
}
```

Respuesta `200`:

```json
{
  "vigentes": {
    "cochi_ia": false,
    "clasificador_ia": false
  },
  "historial": [
    {
      "clave": "cochi_ia",
      "valor": false,
      "fecha": "2026-11-29T21:54:37.799794-06:00",
      "actor_id": "ADMIN"
    }
  ],
  "aplica": "siguiente_platica"
}
```

### `POST /admin/probar-ia`

**Quién la usa:** Administración: una llamada mínima a Claude (cuenta para el tope)

Ejemplo: `POST /admin/probar-ia` · `X-Admin-Token: <token de la sesión de administración>`

Respuesta `200`:

```json
{
  "ok": false,
  "motivo": "sin_clave",
  "modelo": "claude-haiku-5-5"
}
```

## Modo real (P21 y P23)

> Estas rutas existen solo con `MODO=real` (`docs/01` §9). En ese modo no hay `/auth/demo`, `/demo/*` ni
> `X-Demo-User`: cada llamada lleva `Authorization: Bearer <token>` de la sesión. Sin sesión: 401; sin el aviso
> vigente aceptado: 403 con `motivo: aviso_pendiente` (salvo `/cuentas/yo`, `/cuentas/aviso` y `/cuentas/salir`).
> Los errores llevan un `motivo` cerrado (`pin_formato`, `pin_facil`, `telefono`, `correo_en_uso`, `credencial`,
> `espera`, `codigo`…) y nunca regresan el PIN ni la contraseña. Los ejemplos son de un recorrido con datos
> ficticios; los tokens y los códigos se ocultan. En el recorrido el correo es falso: no sale nada.

| Método | Ruta | Quién la usa |
|---|---|---|
| `GET` | `/cuentas/aviso` | Cualquiera (sin sesión): la versión vigente del aviso de privacidad |
| `POST` | `/cuentas/registro/persona` | La persona mayor, al registrarse sola (acepta el aviso al registrarse) |
| `POST` | `/cuentas/registro/cuidador` | Un familiar o cuidador: su cuenta y la de la persona; no ve nada hasta que ella lo autoriza |
| `POST` | `/cuentas/entrar` | Persona mayor (teléfono y PIN) · familiares y Coordinación (correo y contraseña); 3 fallos: 5 min, 10 min, 1 h |
| `POST` | `/cuentas/invitacion` | Un familiar agregado, con su código de invitación (un solo uso, 72 h) |
| `GET` | `/cuentas/yo` | Cualquiera con sesión, aunque no haya aceptado el aviso |
| `POST` | `/cuentas/aviso` | Persona mayor o familiar: acepta la versión vigente del aviso |
| `POST` | `/cuentas/salir` | Cualquiera con sesión: «Cerrar sesión» |
| `PUT` | `/personas/{persona_id}/pin` | Solo el familiar principal; cierra las sesiones de la persona y Cochi se lo dice en su siguiente plática |
| `PUT` | `/cuentas/aparato` | P23 · Familiar o Coordinación: su teléfono para avisos push (la persona mayor no: 403); se borra al salir |
| `PUT` | `/cuentas/telefono` | P24 · Familiar: cambia su propio teléfono de contacto; queda registrado sin los números (la persona mayor no: 403) |
| `DELETE` | `/cuentas/aparato` | P23 · Familiar o Coordinación: deja de recibir avisos push en este teléfono |
| `POST` | `/cuentas/recuperar` | P23 · «Olvidé mi PIN» (sin sesión): manda un código al correo ligado; responde igual exista o no la cuenta |
| `POST` | `/cuentas/recuperar/pin` | P23 · Con el código del correo (un solo uso, 30 min, 3 intentos): PIN nuevo, cierra las sesiones de antes y entra |

### `GET /cuentas/aviso`

**Quién la usa:** Cualquiera (sin sesión): la versión vigente del aviso de privacidad

Ejemplo: `GET /cuentas/aviso` · `(sin encabezado)`

Respuesta `200`:

```json
{
  "version": "2026-11-28-borrador"
}
```

### `POST /cuentas/registro/persona`

**Quién la usa:** La persona mayor, al registrarse sola (acepta el aviso al registrarse)

Ejemplo: `POST /cuentas/registro/persona` · `(sin encabezado)`

Cuerpo:

```json
{
  "nombre": "Rosa",
  "telefono": "5500000021",
  "pin": "<PIN de 8 dígitos>",
  "aviso_version": "2026-11-28-borrador"
}
```

Respuesta `201`:

```json
{
  "token": "<token>",
  "usuario": {
    "id": "P-1002",
    "rol": "persona_mayor",
    "etiqueta": "Rosa"
  }
}
```

### `POST /cuentas/registro/cuidador`

**Quién la usa:** Un familiar o cuidador: su cuenta y la de la persona; no ve nada hasta que ella lo autoriza

Ejemplo: `POST /cuentas/registro/cuidador` · `(sin encabezado)`

Cuerpo:

```json
{
  "nombre": "Lucía",
  "telefono": "5500000101",
  "correo": "lucia@ejemplo.com",
  "contrasena": "<contraseña>",
  "parentesco": "hija",
  "persona": {
    "nombre": "Carmen",
    "telefono": "5500000012",
    "pin": "<PIN de 8 dígitos>"
  },
  "aviso_version": "2026-11-28-borrador"
}
```

Respuesta `201`:

```json
{
  "token": "<token>",
  "usuario": {
    "id": "F-EJEMPLO1",
    "rol": "familiar",
    "etiqueta": "Lucía"
  },
  "persona_id": "P-1001"
}
```

### `POST /cuentas/entrar`

**Quién la usa:** Persona mayor (teléfono y PIN) · familiares y Coordinación (correo y contraseña); 3 fallos: 5 min, 10 min, 1 h

Ejemplo: `POST /cuentas/entrar` · `(sin encabezado)`

Cuerpo:

```json
{
  "identificador": "5500000012",
  "credencial": "<PIN o contraseña>"
}
```

Respuesta `200`:

```json
{
  "token": "<token>",
  "usuario": {
    "id": "P-1001",
    "rol": "persona_mayor",
    "etiqueta": "Carmen"
  },
  "aviso_aceptado": false
}
```

### `POST /cuentas/invitacion`

**Quién la usa:** Un familiar agregado, con su código de invitación (un solo uso, 72 h)

Ejemplo: `POST /cuentas/invitacion` · `(sin encabezado)`

Cuerpo:

```json
{
  "codigo": "<código de invitación o de recuperación>",
  "contrasena": "<contraseña>",
  "aviso_version": "2026-11-28-borrador"
}
```

Respuesta `200`:

```json
{
  "token": "<token>",
  "usuario": {
    "id": "F-EJEMPLO2",
    "rol": "familiar",
    "etiqueta": "Fer"
  }
}
```

### `GET /cuentas/yo`

**Quién la usa:** Cualquiera con sesión, aunque no haya aceptado el aviso

Ejemplo: `GET /cuentas/yo` · `Authorization: Bearer <token de P-1001>`

Respuesta `200`:

```json
{
  "usuario": {
    "id": "P-1001",
    "rol": "persona_mayor",
    "etiqueta": "Carmen"
  },
  "aviso_aceptado": false,
  "aviso_version": "2026-11-28-borrador"
}
```

### `POST /cuentas/aviso`

**Quién la usa:** Persona mayor o familiar: acepta la versión vigente del aviso

Ejemplo: `POST /cuentas/aviso` · `Authorization: Bearer <token de P-1001>`

Cuerpo:

```json
{
  "version": "2026-11-28-borrador"
}
```

Respuesta `200`:

```json
{
  "aviso_aceptado": true
}
```

### `POST /cuentas/salir`

**Quién la usa:** Cualquiera con sesión: «Cerrar sesión»

Ejemplo: `POST /cuentas/salir` · `Authorization: Bearer <token de P-1001>`

Respuesta `204` sin cuerpo.

### `PUT /personas/{persona_id}/pin`

**Quién la usa:** Solo el familiar principal; cierra las sesiones de la persona y Cochi se lo dice en su siguiente plática

Ejemplo: `PUT /personas/P-1001/pin` · `Authorization: Bearer <token de F-LUCIA>`

Cuerpo:

```json
{
  "pin": "<PIN de 8 dígitos>"
}
```

Respuesta `200`:

```json
{
  "persona_id": "P-1001",
  "pin_cambiado_en": "<fecha y hora real>"
}
```

### `PUT /cuentas/aparato`

**Quién la usa:** P23 · Familiar o Coordinación: su teléfono para avisos push (la persona mayor no: 403); se borra al salir

Ejemplo: `PUT /cuentas/aparato` · `Authorization: Bearer <token de F-LUCIA>`

Cuerpo:

```json
{
  "token": "<token>"
}
```

Respuesta `204` sin cuerpo.

### `PUT /cuentas/telefono`

**Quién la usa:** P24 · Familiar: cambia su propio teléfono de contacto; queda registrado sin los números (la persona mayor no: 403)

Ejemplo: `PUT /cuentas/telefono` · `Authorization: Bearer <token de F-LUCIA>`

Cuerpo:

```json
{
  "telefono": "5500000199"
}
```

Respuesta `200`:

```json
{
  "cambiado": true
}
```

### `DELETE /cuentas/aparato`

**Quién la usa:** P23 · Familiar o Coordinación: deja de recibir avisos push en este teléfono

Ejemplo: `DELETE /cuentas/aparato` · `Authorization: Bearer <token de F-LUCIA>`

Respuesta `204` sin cuerpo.

### `POST /cuentas/recuperar`

**Quién la usa:** P23 · «Olvidé mi PIN» (sin sesión): manda un código al correo ligado; responde igual exista o no la cuenta

Ejemplo: `POST /cuentas/recuperar` · `(sin encabezado)`

Cuerpo:

```json
{
  "telefono": "5500000012"
}
```

Respuesta `202`:

```json
{
  "pedido": true
}
```

### `POST /cuentas/recuperar/pin`

**Quién la usa:** P23 · Con el código del correo (un solo uso, 30 min, 3 intentos): PIN nuevo, cierra las sesiones de antes y entra

Ejemplo: `POST /cuentas/recuperar/pin` · `(sin encabezado)`

Cuerpo:

```json
{
  "telefono": "5500000012",
  "codigo": "<código de invitación o de recuperación>",
  "pin": "<PIN de 8 dígitos>"
}
```

Respuesta `200`:

```json
{
  "token": "<token>",
  "usuario": {
    "id": "P-1001",
    "rol": "persona_mayor",
    "etiqueta": "Carmen"
  },
  "aviso_aceptado": true
}
```

# 01 · Proceso, reglas de alerta, estados y plazos

Basado en "AdultCare_Avance2" (secciones 2 y 6), en la retroalimentación docente y en las decisiones del equipo
del 2026-11-18 (ver `BITACORA.md`, "Cambio de requisito: niveles de alerta y jerarquía").
Los valores marcados con ⚙ viven en `data/seed/config_reglas.json` para poder ajustarlos sin tocar código.

## 1. Proceso de inicio a cierre

| # | Paso | Qué pasa | Sistema | Registro |
|---|------|----------|---------|----------|
| 1 | Entrada | La persona abre la app y platica (o escribe / toca una frase). Cada plática es una sesión | App | — |
| 2 | Decisión A | ¿Consentimiento `compartir_familiar` vigente? | CRM | Si no: evento técnico mínimo (fecha, motivo) |
| 3 | Registro (cada turno) | Texto temporal → léxico de crisis (R4) → intención de aviso (R1) → clasificador experimental (etiqueta + confianza + versión) | API (memoria) | Nada persistido aún |
| 4 | Validación (al terminar la plática) | Se calcula la etiqueta de la sesión (§2); se conserva solo lo permitido y el texto se descarta | TPS | Sesión: fecha, duración, consentimiento aplicado, etiqueta, confianza, versión, `experimental=true`, regla de alerta |
| 5 | Decisión B | ¿Se cumple alguna regla R1–R4? R1 y R4 se evalúan en el turno; R2 al cerrar la plática; R3 con el reloj | TPS/MIS | Alerta `Nueva` → `Notificada`, o la alerta abierta sube de nivel (§3) |
| 6 | Seguimiento | La persona responsable revisa y registra: Llamé / Visité / Descarté / No puedo atender + nota | CRM/TPS | Acción con fecha, responsable, motivo |
| 7 | Decisión C | ¿Respondió dentro del plazo? | TPS (reloj) | Vencimiento o "No puedo atender" → siguiente persona de la jerarquía (§4) |
| 8 | Cierre | Atendida / Descartada / Cerrada por revocación | TPS/CRM | Siempre con fecha y quién cerró |

Si nadie de la cadena responde, la alerta llega a `Pendiente de seguimiento humano`. **Es un estado abierto, no un
cierre**: sigue abierta hasta que alguien la marque como Atendida o Descartada.

**Sin consentimiento vigente**: el asistente conversa con normalidad, pero no clasifica, no guarda, **no crea
alertas de ningún tipo (tampoco R4)** y no actualiza la tendencia. Si la persona dice algo del léxico de crisis,
el asistente responde igual con el mensaje de apoyo, la Línea de la Vida y el 911, sin crear alerta. Al terminar le
dice que le avisará a su familiar para que le ayude a activar de nuevo sus permisos. El familiar no recibe nada de
la plática; solo ve el aviso de permiso vencido con instrucciones (§7).

## 2. Clasificación: turno, sesión y día

Etiquetas con confianza `baja` se guardan **con su etiqueta y su confianza** (p. ej. `tristeza`/`baja`), se muestran
como "inconcluso" y no cuentan para ninguna regla.

| Nivel | Cómo se calcula |
|-------|-----------------|
| Turno | El clasificador experimental devuelve etiqueta + confianza (`lexico_clasificador.json`). |
| Sesión (una plática) | Etiqueta = moda de las etiquetas de los turnos con confianza media o alta; empate → la del turno más reciente entre las empatadas. Confianza = moda de las confianzas de esos turnos; empate → la menor. Si ningún turno cuenta: etiqueta del último turno con confianza `baja`. |
| Día (tendencia y R2) | Señal del día = moda de las etiquetas de las sesiones del día con confianza media o alta; empate → la de la sesión más reciente. Confianza del día = moda; empate → la menor. Si ninguna sesión cuenta → `inconcluso`. |

Cada plática crea su propia `Sesion`. La continuidad y R2 cuentan **días con plática**, no sesiones, para que
varias pláticas en un mismo día no pesen más que un día.

## 3. Reglas y niveles de alerta

Principio: **una etiqueta suelta nunca genera alerta**; solo suma a la tendencia.

| Regla | Disparador | Nivel | Fuente |
|-------|-----------|-------|--------|
| R1 · Lo pide ella | La persona pide avisar a su familiar ("avísale a mi hija"). Basta la frase: el asistente **no pregunta ni confirma** | 1 | Solicitud explícita |
| R2 · Patrón repetido | Señal del día `tristeza` o `soledad` con confianza ≥ media en ⚙ **3 de los últimos 5 días con plática** (con consentimiento) | 2 | Historial de sesiones |
| R3 · Deja de usar la app | ⚙ **3 días** sin sesiones teniendo permiso vigente y sin "pausa" activa | 1 (aviso de continuidad) | Fechas de sesión |
| R4 · Dice algo que preocupa | Coincidencia con el **léxico de crisis** (determinista, independiente del clasificador) | 3 | Léxico validado por especialistas |

### Niveles

| Nivel | Nombre interno (no se muestra en pantalla) | Descripción | Tolerancia de la primera persona ⚙ |
|-------|---------------------------------------------|-------------|--------------------------------------|
| 1 | Inquieto/Triste | Malestar ligero o falta de continuidad, sin urgencia | 24 h |
| 2 | Preocupado/Desesperado | Malestar repetido en varias pláticas; se recomienda actuar | 6 h |
| 3 | Al borde del colapso | Situación crítica; atender en el menor tiempo posible | 1.5 h |

Los nombres internos sirven al equipo; en pantalla se usan etiquetas en lenguaje simple (`04_pantallas_y_lenguaje.md` §4).
El nivel sale de la regla que se cumplió, no de una interpretación: el sistema **no** decide gravedad.

Reglas de operación:
- **Una sola alerta abierta por persona.** Si se cumple una regla de nivel mayor, la alerta abierta **sube de nivel**
  (nunca baja) y el plazo de quien la tiene en ese momento se reinicia con la tolerancia del nuevo nivel (§6).
  Si la regla es del mismo nivel o menor, solo se agrega como evidencia. En ambos casos queda un `EventoAlerta`.
- **Sin familiares aceptados**: solo una alerta de **nivel 3** se crea, y va directo a Coordinación
  (`Notificada → Sin respuesta → Pendiente de seguimiento humano` en el mismo momento, con motivo "Sin familiares
  registrados"), siempre que haya consentimiento `escalamiento_coordinacion`. Los niveles 1 y 2 no crean alerta:
  el asistente sigue la conversación con mensajes de apoyo y temas que distraigan.
- R3 no se dispara si la persona activó "Pausa / estoy de viaje" (⚙ máx. 14 días). Se crea a la hora en que se
  revisa el reloj, no en el instante exacto en que se cumplieron los 3 días.
- R4: el asistente responde con apoyo, sin minimizar; menciona la Línea de la Vida (800 911 2000, 24 h, gratuita),
  que en una emergencia llame al 911 y que la app no es un servicio de emergencia.

### Aviso a la persona mayor

El asistente **no pregunta** si debe avisar y **no lo anuncia dentro de la conversación**. Cuando se crea o sube
una alerta aparece un **banner discreto** en la parte superior de su pantalla (textos en `04` §4). El objetivo es
transparencia sin que la persona sienta que la herramienta sirve para vigilarla. R2 se evalúa al cerrar la plática,
así que su banner aparece en la pantalla de cierre. R3 no muestra banner.

### Justificación de umbrales (respuesta a la retroalimentación)

**"3 de los últimos 5 días con plática" (R2)**
- Con uso típico de 1 plática al día, cubre aproximadamente una semana laboral. Contar días evita que varias pláticas
  en una misma tarde difícil disparen el aviso.
- Falso positivo que produce: una mala racha corta (p. ej. un duelo reciente, un aniversario) dispara aviso aunque la persona
  ya esté acompañada. Mitigación: el aviso es descriptivo ("conviene conversar") y el familiar puede descartarlo con motivo.
- Falso negativo que produce: si la persona habla poco (1 plática cada 3 días), el patrón tarda ~2 semanas en verse; y una tristeza
  que el clasificador marca como "inconcluso" no suma. Mitigación: R3 (continuidad) y R1 (solicitud explícita) cubren otros caminos.
- Por qué no 2 de 5: con un clasificador experimental, dos lecturas erróneas bastarían para alertar → fatiga de alertas.
- Por qué no 4 de 5: la detección llegaría demasiado tarde para el propósito de "alerta temprana".
- Se ajustará con datos del piloto (tasa de alertas descartadas vs. atendidas).

**"3 días sin uso" (R3)**
- Falso positivo: viaje, visita familiar, celular descompuesto, hospitalización programada. Mitigación: botón "Pausa"
  y el aviso se presenta como **continuidad**, no como señal de ánimo.
- Falso negativo: la persona sigue usando la app pero está peor (lo cubren R2 y R4); o deja de usarla 2 días cada vez.
- Por qué no 1 día: demasiado ruido (un día sin hablar es normal). Por qué no 7: una semana es mucho tiempo para alguien que vive sola.

## 4. Jerarquía de contactos

- Cada familiar `aceptado` tiene un `orden` (1, 2, 3…) **único por persona**: no hay dos principales. El orden 1 es el
  familiar principal; los siguientes son contactos alternos.
- La notificación va a quien esté más arriba en la jerarquía. Si **vence su plazo** o marca **"No puedo atender"**,
  pasa a la siguiente persona. Después del último familiar sigue Coordinación (si hay consentimiento
  `escalamiento_coordinacion`).
- Si la alerta pasó solo porque **venció el plazo**, quienes ya la recibieron la **siguen viendo** y pueden registrar
  Llamé / Visité / Descarté hasta que se cierre.
- Quien marcó "No puedo atender" la sigue viendo solo en lectura.

## 5. Máquina de estados de una alerta

Estados válidos (no agregar otros): `Nueva`, `Notificada`, `En revisión`, `Atendida`, `Descartada`,
`Sin respuesta`, `Pendiente de seguimiento humano`, `Cerrada por revocación`.

```
Nueva ──(aviso a la persona 1 de la jerarquía; automático)──► Notificada
Notificada ──(la persona responsable abre el detalle)──► En revisión
Notificada | En revisión | Sin respuesta | Pendiente de seguimiento humano
    ──(Llamé/Visité + nota, de alguien de la cadena que ya la recibió y puede actuar, o de Coordinación)──► Atendida
Notificada | En revisión | Sin respuesta | Pendiente de seguimiento humano
    ──(Descarté + motivo, ídem)──► Descartada
Notificada | En revisión ──(vence plazo o "No puedo atender" de la persona 1)──► Sin respuesta   [responsable := persona 2]
Sin respuesta ──(vence plazo o "No puedo atender"; quedan familiares)──► Sin respuesta   [responsable := siguiente; evento de reasignación]
Sin respuesta ──(vence plazo o "No puedo atender" del último familiar)──► Pendiente de seguimiento humano   [responsable := Coordinación]
cualquier estado abierto ──(la persona revoca compartir_familiar)──► Cerrada por revocación
```

- Estados abiertos: Nueva, Notificada, En revisión, Sin respuesta, Pendiente de seguimiento humano.
- Estados finales: Atendida, Descartada, Cerrada por revocación. No se reabren.
- Subir de nivel **no cambia el estado**: crea un `EventoAlerta` con `de_estado = a_estado` y motivo "sube a nivel N".
- Si no hay contacto alterno aceptado: de `Notificada/En revisión` al vencer pasa directo a `Sin respuesta`
  y en el mismo momento a `Pendiente de seguimiento humano` (dos eventos registrados).
- Si no hay consentimiento `escalamiento_coordinacion`: la alerta queda en `Pendiente de seguimiento humano`
  visible para persona mayor y familiares, **sin** asignarse a Coordinación (se registra el motivo).
- Ver la lista de alertas no la abre; abrir el detalle sí (Notificada → En revisión).
- Toda transición crea un `EventoAlerta` (de_estado, a_estado, fecha, actor, motivo). Nada se borra.
- **El sistema nunca transita a Atendida.** Solo transiciones por vencimiento y revocación son automáticas.

## 6. Plazos y "tiempo restante"

- Tolerancia de la persona en la posición `k` de la cadena (k = 0 la primera, Coordinación incluida al final):
  `tolerancia(nivel, k) = max(base(nivel) − k × ⚙1 h, ⚙30 min)`.

  | Nivel | Persona 1 | Persona 2 | Persona 3 (p. ej. Coordinación) |
  |-------|-----------|-----------|----------------------------------|
  | 1 | 24 h | 23 h | 22 h |
  | 2 | 6 h | 5 h | 4 h |
  | 3 | 1.5 h | 30 min | 30 min |

- Plazo vigente = `inicio_responsable + tolerancia(nivel, k)`. Se reinicia al cambiar de responsable y al subir de nivel.
- Vence cuando `ahora >= plazo vigente`.
- La UI muestra "vence en 5 h" / "venció hace 2 h" calculado con el reloj simulado.
- Un job `revisar_reloj(ahora)` (llamado al consultar alertas y al adelantar el reloj) aplica las transiciones por
  vencimiento y evalúa R3.

## 7. Revocación, permiso vencido y baja

- **Revocación**: la persona puede retirar `compartir_familiar` desde Ajustes o por voz ("ya no quiero compartir").
  Efecto inmediato: alertas abiertas → `Cerrada por revocación`; fecha en CRM. El familiar **ya no ve nada** (ni
  tendencia, ni historial, ni alertas, tampoco las cerradas): solo el aviso "{nombre} dejó de compartir el {fecha}".
  El vínculo no cambia: lo que se retira es el permiso. La persona decide si conserva o borra su historial.
- **Permiso vencido** (no revocado): no se comparte nada; el familiar ve solo el aviso de permiso vencido con
  instrucciones para ayudarle a renovarlo desde la app de la persona. El aviso sale de `Consentimiento.vence_en`,
  no de las sesiones, así que no revela si la persona platicó. El familiar **no puede** activar el permiso.
- Vigencia: un consentimiento está vigente si fue otorgado, no fue revocado y `vence_en` es posterior al reloj.
- Fallecimiento (propuesta, ver `06_decisiones_etapa_final.md`): se trata como baja de cuenta;
  alertas abiertas → `Cerrada por revocación` con motivo "baja de la cuenta".

## 8. Taxonomía emocional del MVP (a validar con especialistas)

`tranquilidad` · `alegría` · `nostalgia` · `tristeza` · `soledad` · `inquietud` · `enojo` · `inconcluso`

En la UI se muestran como **señales** ("señales de soledad"), nunca como estados de salud.

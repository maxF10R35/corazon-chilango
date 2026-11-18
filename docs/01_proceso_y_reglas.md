# 01 · Proceso, reglas de alerta, estados y plazos

Basado en "AdultCare_Avance2" (secciones 2 y 6) y en la retroalimentación docente.
Los valores marcados con ⚙ viven en `api/app/config_reglas.json` para poder ajustarlos sin tocar código.

## 1. Proceso de inicio a cierre

| # | Paso | Qué pasa | Sistema | Registro |
|---|------|----------|---------|----------|
| 1 | Entrada | La persona abre la app y habla (o escribe / toca una frase) | App | — |
| 2 | Decisión A | ¿Consentimiento `compartir_familiar` vigente? | CRM | Si no: evento técnico mínimo (fecha, motivo) |
| 3 | Registro | Texto temporal → léxico de crisis → clasificador experimental (etiqueta + confianza + versión) | API (memoria) | Nada persistido aún |
| 4 | Validación | Se conserva solo lo permitido; el texto se descarta | TPS | Sesión: fecha, duración, consentimiento aplicado, etiqueta, confianza, versión, `experimental=true` |
| 5 | Decisión B | ¿Se cumple alguna regla R1–R4? | TPS/MIS | Alerta `Nueva` → `Notificada` |
| 6 | Seguimiento | El responsable revisa y registra acción: Llamé / Visité / Descarté + nota | CRM/TPS | Acción con fecha, responsable, motivo |
| 7 | Decisión C | ¿Respondió dentro del plazo? | TPS (reloj) | Vencimiento → escalamiento |
| 8 | Cierre | Atendida / Descartada / Cerrada por revocación / Pendiente de seguimiento humano | TPS/CRM | Siempre con fecha y quién cerró |

**Sin consentimiento vigente**: el asistente conversa con normalidad, pero no clasifica, no guarda, no crea
alertas, no actualiza tendencia y al final ofrece reactivar permisos. El familiar no recibe nada nuevo.

## 2. Reglas de alerta

Principio: **una etiqueta suelta nunca genera alerta**; solo suma a la tendencia.
Etiquetas con confianza `baja` se guardan como `inconcluso` y no cuentan para ninguna regla.

| Regla | Disparador | Prioridad | Plazo responsable | Fuente |
|-------|-----------|-----------|-------------------|--------|
| R1 · Lo pide ella | La persona pide explícitamente avisar a su familiar ("avísale a mi hija") — intención detectada por frases + confirmación del asistente ("¿Quiere que le avise a Ana?" → "sí") | Normal | ⚙ 24 h | Solicitud explícita |
| R2 · Patrón repetido | Señales `tristeza` o `soledad` con confianza ≥ media en ⚙ **3 de las últimas 5** sesiones con consentimiento | Normal | ⚙ 24 h | Historial de sesiones |
| R3 · Deja de usar la app | ⚙ **3 días** sin sesiones teniendo permiso vigente y sin "pausa" activa | Informativa (aviso de continuidad) | ⚙ 24 h | Fechas de sesión |
| R4 · Dice algo que preocupa | Coincidencia con el **léxico de crisis** (determinista, independiente del clasificador) | Alta | ⚙ 2 h | Léxico validado por especialistas |

Reglas adicionales de operación:
- No se crea una alerta R2 nueva si ya hay una R2 abierta para la misma persona (se agrega la sesión como evidencia).
- R3 no se dispara si la persona activó "Pausa / estoy de viaje" (⚙ máx. 14 días).
- R4: el asistente responde con apoyo, sin minimizar; menciona la Línea de la Vida (800 911 2000, 24 h, gratuita)
  y que en una emergencia llame al 911; le dice que avisó a su familiar y que la app no es un servicio de emergencia.
  El sistema **no** decide gravedad.

### Justificación de umbrales (respuesta a la retroalimentación)

**"3 de las últimas 5 sesiones" (R2)**
- Con uso típico de 1 sesión al día, cubre aproximadamente una semana laboral.
- Falso positivo que produce: una mala racha corta (p. ej. un duelo reciente, un aniversario) dispara aviso aunque la persona
  ya esté acompañada. Mitigación: el aviso es descriptivo ("conviene conversar") y el familiar puede descartarlo con motivo.
- Falso negativo que produce: si la persona habla poco (1 sesión cada 3 días), el patrón tarda ~2 semanas en verse; y una tristeza
  que el clasificador marca como "inconcluso" no suma. Mitigación: R3 (continuidad) y R1 (solicitud explícita) cubren otros caminos.
- Por qué no 2 de 5: con un clasificador experimental, dos lecturas erróneas bastarían para alertar → fatiga de alertas.
- Por qué no 4 de 5: la detección llegaría demasiado tarde para el propósito de "alerta temprana".
- Se ajustará con datos del piloto (tasa de alertas descartadas vs. atendidas).

**"3 días sin uso" (R3)**
- Falso positivo: viaje, visita familiar, celular descompuesto, hospitalización programada. Mitigación: botón "Pausa"
  y el aviso se presenta como **continuidad**, no como señal de ánimo.
- Falso negativo: la persona sigue usando la app pero está peor (lo cubren R2 y R4); o deja de usarla 2 días cada vez.
- Por qué no 1 día: demasiado ruido (un día sin hablar es normal). Por qué no 7: una semana es mucho tiempo para alguien que vive sola.

## 3. Máquina de estados de una alerta

Estados válidos (no agregar otros): `Nueva`, `Notificada`, `En revisión`, `Atendida`, `Descartada`,
`Sin respuesta`, `Pendiente de seguimiento humano`, `Cerrada por revocación`.

```
Nueva ──(aviso enviado al familiar principal; automático)──► Notificada
Notificada ──(el responsable abre la alerta)──► En revisión
Notificada | En revisión ──(acción "Llamé"/"Visité" + nota)──► Atendida
Notificada | En revisión ──(acción "Descarté" + motivo)──► Descartada
Notificada | En revisión ──(vence plazo del principal)──► Sin respuesta   [responsable := contacto alterno; nuevo plazo]
Sin respuesta ──(alterno registra Llamé/Visité)──► Atendida
Sin respuesta ──(alterno registra Descarté + motivo)──► Descartada
Sin respuesta ──(vence plazo del alterno)──► Pendiente de seguimiento humano   [responsable := Coordinación del piloto]
Pendiente de seguimiento humano ──(coordinación registra contacto)──► Atendida
Pendiente de seguimiento humano ──(coordinación registra motivo)──► Descartada
cualquier estado abierto ──(la persona revoca compartir_familiar)──► Cerrada por revocación
```

- Estados abiertos: Nueva, Notificada, En revisión, Sin respuesta, Pendiente de seguimiento humano.
- Estados finales: Atendida, Descartada, Cerrada por revocación. No se reabren.
- Si no hay contacto alterno aceptado: de `Notificada/En revisión` al vencer pasa directo a `Sin respuesta`
  y en el mismo momento a `Pendiente de seguimiento humano` (dos eventos registrados).
- Si no hay consentimiento `escalamiento_coordinacion`: la alerta queda en `Pendiente de seguimiento humano`
  visible para persona mayor y familiares, **sin** asignarse a Coordinación (se registra el motivo).
- Toda transición crea un `EventoAlerta` (de_estado, a_estado, fecha, actor, motivo). Nada se borra.
- **El sistema nunca transita a Atendida.** Solo transiciones por vencimiento y revocación son automáticas.

## 4. Plazos y "tiempo restante"

- Plazo vigente = `fecha_inicio_responsable + plazo(prioridad)`; se reinicia al cambiar de responsable.
- La UI muestra "vence en 18 h" / "venció hace 2 h" calculado con el reloj simulado.
- Un job `revisar_vencimientos(ahora)` (llamado al consultar alertas y al adelantar el reloj) aplica transiciones por vencimiento.

## 5. Revocación y baja

- La persona puede retirar `compartir_familiar` desde Ajustes o por voz ("ya no quiero compartir").
  Efecto inmediato: el familiar deja de recibir datos nuevos, alertas abiertas → `Cerrada por revocación`,
  fecha en CRM. La persona decide si conserva o borra su historial.
- Fallecimiento (propuesta, ver `06_decisiones_etapa_final.md`): se trata como baja de cuenta;
  alertas abiertas → `Cerrada por revocación` con motivo "baja de la cuenta".

## 6. Taxonomía emocional del MVP (a validar con especialistas)

`tranquilidad` · `alegría` · `nostalgia` · `tristeza` · `soledad` · `inquietud` · `enojo` · `inconcluso`

En la UI se muestran como **señales** ("señales de soledad, confianza media"), nunca como estados de salud.

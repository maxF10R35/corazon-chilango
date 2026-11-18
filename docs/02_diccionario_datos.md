# 02 · Diccionario de datos y trazabilidad dato → pantalla

Regla docente: *si una pantalla muestra un dato, el diccionario explica de dónde proviene*.
Si un elemento de pantalla no tiene fila aquí, **no se muestra**.

## 1. Entidades (modelo para `api/app/models/`)

### CRM
| Entidad | Campos | Notas |
|---------|--------|-------|
| `Persona` | id (`P-0012`), alias, nombre_pila, edad, alcaldia, telefono (ficticio), pausa_hasta (nullable), activa | ID seudónimo; nunca se envía nombre al proveedor de voz |
| `Familiar` | id (`F-ANA`), nombre_pila, telefono (ficticio) | |
| `Vinculo` | persona_id, familiar_id, parentesco, orden (1, 2, 3…; nulo mientras no esté aceptado), estado (`solicitud_pendiente`/`autorizado`/`aceptado`/`revocado`), fecha_estado | Jerarquía: `orden` único por persona; 1 = principal. Solo `aceptado` recibe datos. `autorizado` = la persona invitó y falta que el familiar acepte; si el familiar pidió acceso y la persona lo aprueba, pasa directo a `aceptado` al final de la jerarquía. `parentesco` sirve para entender "avísale a mi hija" (R1) |
| `Consentimiento` | persona_id, tipo (`compartir_familiar`, `medicamentos`, `ubicacion`, `escalamiento_coordinacion`), vigente, otorgado_en, vence_en, revocado_en | Historial: cada cambio es una fila nueva. `vigente` se calcula con el reloj (otorgado, no revocado y `vence_en` posterior) |
| `Coordinador` | id (`C-COY01`), nombre, horario_cobertura | Rol "seguimiento humano" del piloto |

### TPS
| Entidad | Campos | Notas |
|---------|--------|-------|
| `Sesion` | id, persona_id, inicio, fin, duracion_seg, consentimiento_aplicado (bool), etiqueta, confianza (`baja/media/alta`), version_clasificador, experimental=true, corregida_por_persona (bool), regla_alerta (`0`/`R1`/`R2`/`R4`), alerta_id (nullable) | **Sin texto**. Una fila por plática. Con confianza `baja` se guarda la etiqueta y se muestra "inconcluso". `regla_alerta` = `0` si la sesión no aportó a ninguna alerta; si no, la regla que cumplió (evidencia). R3 no tiene sesión de origen. Si no hubo consentimiento no se crea Sesion, solo `EventoTecnico` |
| `EventoTecnico` | id, persona_id, fecha, tipo (`sesion_sin_consentimiento`, `solicitud_acceso`, ...), motivo | Mínimo |
| `Alerta` | id, persona_id, regla (`R1..R4`, la que la creó), nivel (`1/2/3`), estado, responsable_tipo (`familiar/coordinacion`), responsable_id, posicion_cadena (0, 1, 2…), inicio_responsable, creada_en, cerrada_en, cerrada_por, motivo_cierre | Una sola abierta por persona; el nivel solo sube. El plazo se calcula (`01` §6), no se guarda |
| `EventoAlerta` | id, alerta_id, de_estado, a_estado, fecha, actor_id, motivo | Bitácora no borrable. También registra reasignaciones y subidas de nivel (`de_estado = a_estado`) |
| `AccionFamiliar` | id, alerta_id, actor_id, tipo (`llame/visite/descarte/no_puedo_atender/intento_contacto/solicito_apoyo`), nota, fecha | No editable; se pueden agregar notas. También la registra Coordinación. `intento_contacto` no cambia el estado |
| `Medicamento` | id, persona_id, nombre, hora, activo | Sin dosis. Solo recordatorio |
| `TomaMedicamento` | id, medicamento_id, fecha, confirmada (bool) | La persona confirma |

### MIS (calculado, no se guarda)
- `tendencia_semanal(persona, desde)` → por día: señal del día + confianza del día (moda, `01` §2); resumen
  "señales de X en N de 7 días" con la confianza por moda de esos días (empate → la menor). Las barras por día que ve
  el familiar **no** muestran la confianza; solo el resumen semanal.
- `continuidad(persona)` → días con al menos una plática en los últimos 7 ("5 de 7").
- `pendientes(familiar)` → alertas abiertas donde es responsable.

### Nunca se guarda
Texto o audio de la conversación · ubicación · nombres de terceros mencionados en la charla · resúmenes libres generados por IA (fuera del MVP).

## 2. Trazabilidad pantalla → dato

| Pantalla | Elemento visible | Dato / origen | Quién lo ve |
|----------|------------------|---------------|-------------|
| A · Operación | "¡Hola, Carmen!" | Persona.nombre_pila | Persona mayor |
| A | Permisos activos (chips) | Consentimiento vigente por tipo | Persona mayor |
| A | Próximo recordatorio "19:30 · Calcio" | Medicamento.nombre + hora | Persona mayor (familiar solo con permiso `medicamentos`) |
| A | Botón "Dejar de compartir" | Acción → revoca `compartir_familiar` | Persona mayor |
| A | Botón SOS | No usa datos; abre `tel:911` | Persona mayor |
| Conversación | Burbujas de texto | Texto temporal en memoria de la app; se borra al cerrar | Solo la persona, durante la sesión |
| A / cierre de plática | Banner discreto "Le avisamos a Ana…" | Alerta creada o con nivel subido (R1, R2, R4) + Vinculo `orden` 1 | Persona mayor |
| B · Seguimiento | Fila de alerta: fecha, motivo, nivel (en lenguaje simple), estado, responsable, tiempo restante | Alerta + EventoAlerta + reloj | Familiares de la cadena que ya la recibieron |
| B | Botones Llamé / Visité / Descarté / No puedo atender + nota | Crea AccionFamiliar y transición | Quien la tiene asignada y quienes la recibieron por vencimiento |
| B | "Se avisó a Marco (contacto alterno) el 23/11 15:05" | EventoAlerta (→ Sin respuesta) + Vinculo `orden` siguiente | Familiares de la cadena, persona |
| C · Decisión | Barras por día con la señal del día (sin confianza) | MIS.tendencia_semanal desde Sesion | Familiar `orden` 1 |
| C | Resumen "Señales de tristeza en 3 de 7 días · confianza media" | MIS.tendencia_semanal (moda) | Familiar `orden` 1 |
| C | Leyenda fija "Resultado experimental. No es un diagnóstico." | Constante de copy | Familiar |
| C | "Días con plática: 5 de 7" | MIS.continuidad | Familiar, persona |
| C | "Alertas pendientes: 1" | MIS.pendientes | Familiar |
| C | Botones "Llamar" / "Solicitar apoyo humano" | AccionFamiliar (`solicito_apoyo`) | Familiar |
| B / C | Aviso "{nombre} dejó de compartir el {fecha}" (y nada más) | Consentimiento `compartir_familiar`.revocado_en | Familiares |
| B / C | Aviso de permiso vencido con instrucciones (y nada más) | Consentimiento `compartir_familiar`.vence_en | Familiares |
| Coordinación | Lista de pendientes: ID seudónimo, nombre de pila, teléfono, nivel, regla, fechas, intentos | Alerta en `Pendiente de seguimiento humano` + consentimiento `escalamiento_coordinacion`. El teléfono **solo** se ve en este estado | Coordinación |
| Ajustes | Historial "Mis señales" con opción "No era así" | Sesion.etiqueta/confianza → `corregida_por_persona` | Persona mayor |
| Ajustes | Solicitudes de acceso ("Roberto pidió ver su resumen") | Vinculo `solicitud_pendiente` + EventoTecnico `solicitud_acceso` | Persona mayor |

## 3. Conservación (propuesta del equipo, a validar)
| Dato | Plazo |
|------|-------|
| Texto temporal | Se descarta al terminar el turno (máx. 24 h en proveedor externo, a verificar contractualmente) |
| Sesión, alerta, acciones | 12 meses desde el cierre |
| Historial de consentimientos | 12 meses |
| Medicamentos | Hasta que la persona los elimine |

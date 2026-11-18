# 02 · Diccionario de datos y trazabilidad dato → pantalla

Regla docente: *si una pantalla muestra un dato, el diccionario explica de dónde proviene*.
Si un elemento de pantalla no tiene fila aquí, **no se muestra**.

## 1. Entidades (modelo para `api/app/models/`)

### CRM
| Entidad | Campos | Notas |
|---------|--------|-------|
| `Persona` | id (`P-0012`), alias, nombre_pila, edad, alcaldia, telefono (ficticio), pausa_hasta (nullable), activa | ID seudónimo; nunca se envía nombre al proveedor de voz |
| `Familiar` | id (`F-ANA`), nombre_pila, telefono (ficticio) | |
| `Vinculo` | persona_id, familiar_id, rol (`principal`/`alterno`), estado (`solicitud_pendiente`/`autorizado`/`aceptado`/`revocado`), fecha_estado | `aceptado` = el familiar aceptó; solo `autorizado`+`aceptado` recibe datos |
| `Consentimiento` | persona_id, tipo (`compartir_familiar`, `medicamentos`, `ubicacion`, `escalamiento_coordinacion`), vigente, otorgado_en, vence_en, revocado_en | Historial: cada cambio es una fila nueva |
| `Coordinador` | id (`C-COY01`), nombre, horario_cobertura | Rol "seguimiento humano" del piloto |

### TPS
| Entidad | Campos | Notas |
|---------|--------|-------|
| `Sesion` | id, persona_id, inicio, fin, duracion_seg, consentimiento_aplicado (bool), etiqueta, confianza (`baja/media/alta`), version_clasificador, experimental=true, corregida_por_persona (bool) | **Sin texto**. Si no hubo consentimiento no se crea Sesion, solo `EventoTecnico` |
| `EventoTecnico` | id, persona_id, fecha, tipo (`sesion_sin_consentimiento`, `solicitud_acceso`, ...), motivo | Mínimo |
| `Alerta` | id, persona_id, regla (`R1..R4`), prioridad (`normal/informativa/alta`), estado, responsable_tipo (`familiar_principal/alterno/coordinacion`), responsable_id, inicio_responsable, creada_en, cerrada_en, cerrada_por, motivo_cierre | |
| `EventoAlerta` | id, alerta_id, de_estado, a_estado, fecha, actor_id, motivo | Bitácora no borrable |
| `AccionFamiliar` | id, alerta_id, actor_id, tipo (`llame/visite/descarte/intento_contacto/solicito_apoyo`), nota, fecha | No editable; se pueden agregar notas |
| `Medicamento` | id, persona_id, nombre, hora, activo | Sin dosis. Solo recordatorio |
| `TomaMedicamento` | id, medicamento_id, fecha, confirmada (bool) | La persona confirma |

### MIS (calculado, no se guarda)
- `tendencia_semanal(persona, desde)` → por día: señal dominante + confianza; conteo "señales de X en N de 7 días".
- `continuidad(persona)` → sesiones registradas en 7 días ("5 de 7").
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
| Conversación | "Le avisé a Ana" | Alerta creada (R1/R4) + Vinculo principal | Persona mayor |
| B · Seguimiento | Fila de alerta: fecha, motivo, estado, responsable, tiempo restante | Alerta + EventoAlerta + reloj | Familiar principal / alterno (solo la escalada) |
| B | Botones Llamé / Visité / Descarté + nota | Crea AccionFamiliar y transición | Responsable vigente |
| B | "Se avisó a Marco (contacto alterno) el 24/11 10:00" | EventoAlerta (→ Sin respuesta) + Vinculo alterno | Familiar principal, alterno, persona |
| C · Decisión | "Señales de tristeza en 3 de 7 días · confianza media" | MIS.tendencia_semanal desde Sesion | Familiar autorizado |
| C | Leyenda fija "Resultado experimental. No es un diagnóstico." | Constante de copy | Familiar |
| C | "Sesiones registradas: 5 de 7" | MIS.continuidad | Familiar, persona |
| C | "Alertas pendientes: 1" | MIS.pendientes | Familiar |
| C | Botones "Llamar" / "Solicitar apoyo humano" | AccionFamiliar (`solicito_apoyo`) | Familiar |
| Coordinación | Lista de pendientes: ID seudónimo, regla, fechas, intentos | Alerta en `Pendiente de seguimiento humano` + consentimiento `escalamiento_coordinacion` | Coordinación |
| Ajustes | Historial "Mis señales" con opción "No era así" | Sesion.etiqueta/confianza → `corregida_por_persona` | Persona mayor |
| Ajustes | Solicitudes de acceso ("Roberto pidió ver tu resumen") | Vinculo `solicitud_pendiente` | Persona mayor |

## 3. Conservación (propuesta del equipo, a validar)
| Dato | Plazo |
|------|-------|
| Texto temporal | Se descarta al terminar el turno (máx. 24 h en proveedor externo, a verificar contractualmente) |
| Sesión, alerta, acciones | 12 meses desde el cierre |
| Historial de consentimientos | 12 meses |
| Medicamentos | Hasta que la persona los elimine |

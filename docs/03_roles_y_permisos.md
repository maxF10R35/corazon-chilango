# 03 · Roles y permisos

Implementar como una función de autorización central en `api/app/domain/permisos.py`
(`puede(actor, accion, recurso) -> bool`) con pruebas por cada celda de la matriz.

| Rol | Registrar | Consultar | Modificar | Cerrar |
|-----|-----------|-----------|-----------|--------|
| **Persona mayor** | Conversaciones, medicamentos, consentimientos, familiares | Su historial de señales y sus alertas | Consentimientos, familiares, medicamentos, pausa; marcar "No era así" | Revoca accesos (no cierra alertas) |
| **Familiar principal** (`aceptado`, `orden` 1) | Su acción ante una alerta (incluye "No puedo atender") | Tendencia semanal (confianza solo en el resumen) y alertas; medicamentos solo con permiso; **nunca** transcripciones | Estado de la alerta y notas; **nunca** consentimientos | Alertas que recibió y puede atender, con motivo |
| **Contacto alterno** (`aceptado`, `orden` ≥ 2) | Su acción ante la alerta que le llegó (incluye "No puedo atender") | **Solo** las alertas que le llegaron por la jerarquía; las sigue viendo aunque pasen al siguiente | Estado y notas de esas alertas | Esas alertas, con motivo, salvo si marcó "No puedo atender" (solo lectura) |
| **Coordinación del piloto** ("seguimiento humano") | Intentos de contacto, derivación | **Solo** alertas en `Pendiente de seguimiento humano` con consentimiento de escalamiento: ID seudónimo, nombre de pila, teléfono ficticio, nivel, regla, fechas e intentos previos. El teléfono **solo** después de que ningún familiar respondió. **No** ve tendencia, etiquetas ni historial | Asignación y notas | Esas alertas, con motivo |
| **Familiar tras revocación o con permiso vencido** | — | **Nada**: solo el aviso de revocación, o el de permiso vencido con instrucciones | — | — |
| **Familiar con solicitud pendiente** | Solicitud de acceso | Nada de la persona (solo "Tu solicitud está pendiente") | — | — |
| **Demo/Admin** (solo local) | Adelantar reloj, reiniciar semilla | Bitácora de eventos | — | — |

## Casos que la demo debe probar
1. Dos familiares piden acceso y la persona solo autorizó a uno → el autorizado ve tendencia y alertas; el otro ve
   "Tu solicitud está pendiente"; la solicitud queda en `EventoTecnico` y la persona la ve en Ajustes.
2. El alterno intenta ver una alerta que no le llegó → 403 y mensaje claro.
3. El familiar intenta modificar un consentimiento → 403.
4. Coordinación intenta ver la tendencia → 403; intenta ver el teléfono de una alerta que no está en
   `Pendiente de seguimiento humano` → 403.
5. Tras revocación, el familiar consulta → no ve nada (ni alertas cerradas ni tendencia); solo
   "{nombre} dejó de compartir el {fecha}".
6. Con permiso vencido, el familiar consulta → no ve nada; solo el aviso de permiso vencido con instrucciones.
7. Quien marcó "No puedo atender" intenta registrar Llamé/Visité/Descarté en esa alerta → 403.

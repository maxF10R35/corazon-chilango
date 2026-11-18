# 03 · Roles y permisos

Implementar como una función de autorización central en `api/app/domain/permisos.py`
(`puede(actor, accion, recurso) -> bool`) con pruebas por cada celda de la matriz.

| Rol | Registrar | Consultar | Modificar | Cerrar |
|-----|-----------|-----------|-----------|--------|
| **Persona mayor** | Conversaciones, medicamentos, consentimientos, familiares | Su historial de señales y sus alertas | Consentimientos, familiares, medicamentos, pausa; marcar "No era así" | Revoca accesos (no cierra alertas) |
| **Familiar principal** (`autorizado`+`aceptado`) | Su acción ante una alerta | Tendencia semanal y alertas; medicamentos solo con permiso; **nunca** transcripciones | Estado de la alerta y notas; **nunca** consentimientos | Alertas que atendió, con motivo |
| **Contacto alterno** | Su acción ante la alerta escalada | **Solo** las alertas que se le escalaron | Estado y notas de esa alerta | Esa alerta, con motivo |
| **Coordinación del piloto** ("seguimiento humano") | Intentos de contacto, derivación | **Solo** alertas en `Pendiente de seguimiento humano` con consentimiento de escalamiento: ID seudónimo, nombre de pila, teléfono ficticio, regla, fechas e intentos previos. **No** ve tendencia, etiquetas ni historial | Asignación y notas | Esas alertas, con motivo |
| **Familiar con solicitud pendiente** | Solicitud de acceso | Nada de la persona (solo "Tu solicitud está pendiente") | — | — |
| **Demo/Admin** (solo local) | Adelantar reloj, reiniciar semilla | Bitácora de eventos | — | — |

## Casos que la demo debe probar
1. Dos familiares piden acceso y la persona solo autorizó a uno → el autorizado ve tendencia y alertas; el otro ve
   "Tu solicitud está pendiente"; la solicitud queda en `EventoTecnico` y la persona la ve en Ajustes.
2. El alterno intenta ver una alerta que no se le escaló → 403 y mensaje claro.
3. El familiar intenta modificar un consentimiento → 403.
4. Coordinación intenta ver la tendencia → 403.
5. Tras revocación, el familiar consulta → no recibe datos nuevos; ve "La persona dejó de compartir el XX".

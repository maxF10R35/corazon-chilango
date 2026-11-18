# 00 · Contexto del proyecto

**Proyecto**: Corazón Chilango (antes AdultCare) · Grupo 602 · Flores Villalpando, Palacios Rivas, Valle Padrón.
**Piloto**: alcaldía Coyoacán, CDMX, con datos ficticios.

## Problema
Personas mayores que se valen por sí mismas pero viven solas pasan horas sin conversar; sus familias (en la
práctica, sobre todo las mujeres de la familia) se enteran tarde cuando cambia su ánimo o su rutina.

## Qué es
App de voz: la persona platica con un asistente de escucha activa que le pregunta cómo está y le recuerda sus
medicamentos. El sistema guarda solo una señal no clínica de cómo se sintió y la convierte en una tendencia
semanal para un familiar que ella eligió. Si se cumplen reglas claras, se crea una alerta con responsable, plazo,
escalamiento y cierre registrado.

## Qué NO es
No diagnostica, no reemplaza a psicólogo ni geriatra, no es servicio de emergencias, no vigila ubicación,
no presenta una emoción inferida como hecho médico.

## Usuarios
1. **Persona mayor** (usuaria principal, decide qué se comparte).
2. **Familiar autorizado** (principal) y **contacto alterno**.
3. **Coordinación del piloto** (seguimiento humano cuando nadie responde).

## Sistemas de información (marco de la materia)
| Sistema | En el prototipo |
|---------|-----------------|
| TPS | Sesiones, alertas, acciones y eventos con fecha, responsable y estado |
| CRM | Personas, familiares, vínculos, consentimientos e historial de acciones |
| MIS | Tendencia semanal descriptiva, continuidad y pendientes |
| DSS | Futuro: sugerir alternativas de seguimiento (nunca diagnóstico) |
| ERP | Futuro: asignación de personal si se integra con el SIPC-AM |
| EIS | No aplica en este alcance |

## Qué pide la etapa actual (retroalimentación)
1. Corregir inconsistencias de pantallas (ver `04_pantallas_y_lenguaje.md`).
2. Definir el "seguimiento humano" (rol, qué ve, qué hace, qué se registra, plazos).
3. Justificar umbrales "3 de 5" y "3 días" (ver `01_proceso_y_reglas.md`).
4. **Prototipo demostrable** con una conversación completa hasta el cierre de alerta o sesión.
5. Responder por escrito tres preguntas y agregar la sección "Decisiones de la etapa final"
   (ver `06_decisiones_etapa_final.md`).
6. Declarar uso de IA y citar fuentes.

## Documentos originales
En `docs/referencias/` (copiar ahí los archivos del equipo):
- `AdultCare_Avance2.pdf` — diseño del sistema (fuente principal).
- `AdultCare presentación del proyecto.docx` — visión de negocio, ética, legal y ciencia de datos.
- `Retroalimentación Adultcare.txt` — correcciones de esta etapa.
- `memoria_dno_uc_2023_...pdf` — tesis "Cartas de conversación para personas mayores" (Proyecto Lazos):
  referencia para el banco de temas del asistente (vida cotidiana, relaciones, bienestar, recreación, saberes, reflexiones).
- `Pantallas App/` — capturas del prototipo visual anterior.

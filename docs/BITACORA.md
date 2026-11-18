# Bitácora del proyecto

Una entrada por fase o sesión de trabajo. La sección "Uso de IA" sirve para la declaración que pide el docente.

## Plantilla

### AAAA-MM-DD · Fase N · título corto
- **Hecho**:
- **Decisiones** (y por qué):
- **Decisiones pendientes** (para el equipo/docente):
- **Pruebas**: `pytest` N pasan · `check_lenguaje` OK/errores
- **Uso de IA**: herramienta (Claude Code), prompt usado (`prompts/Pxx`), qué generó, qué revisó/corrigió el equipo.

---

### 2026-11-18 · Fase 0 · Reconocimiento y cambio de requisito: niveles de alerta y jerarquía
- **Hecho**: reconocimiento P00 (resumen, transiciones, entidades por escenario, 10 contradicciones y 14 huecos).
  Con las respuestas del equipo se actualizaron `docs/01`–`06`, `tools/lenguaje_prohibido.json`, la semilla
  (`config_reglas.json` con niveles y escalamiento, `seed.json` con `orden` y Elena como usuaria de demo,
  `conversacion_guion.json` sin preguntas de aviso) y los prompts P03, P04, P05, P07, P08 y P09. Todavía no hay código.
- **Cambio de requisito** (lo pidió el equipo):
  - Niveles de alerta: 1 (24 h) = R1, R3; 2 (6 h) = R2; 3 (1.5 h) = R4. La regla 3 de CLAUDE.md se mantiene.
  - Tolerancia: 1 h menos por cada salto de persona en la cadena, con mínimo de 30 min (`01` §6).
  - Una sola alerta abierta por persona; el nivel solo sube y el plazo se reinicia al subir.
  - Jerarquía de contactos (`Vinculo.orden`, sin dos principales). Nueva acción "No puedo atender": pasa la alerta
    al siguiente sin crear un estado nuevo. Si solo vence el plazo, quienes ya la recibieron la siguen viendo y
    pueden atenderla.
  - R1 sin confirmación. El asistente nunca pregunta si avisar; el aviso a la persona es un banner discreto.
  - Sin consentimiento no se crea ninguna alerta, tampoco R4; solo el mensaje de apoyo.
  - Tras revocación el familiar solo ve el aviso de revocación. Con permiso vencido, solo un aviso con instrucciones.
  - Coordinación ve el teléfono únicamente en `Pendiente de seguimiento humano`.
  - Confianza baja: se guarda la etiqueta con confianza `baja` y se muestra "inconcluso".
  - Moda por sesión y por día. El familiar ve la confianza solo en el resumen semanal, no en las barras por día.
  - Una `Sesion` por plática. Continuidad y R2 cuentan días con plática.
  - Nuevos campos: `Sesion.regla_alerta` (`0`/R) + `alerta_id`, `Alerta.nivel`, `Alerta.posicion_cadena`,
    `Vinculo.parentesco` y `Vinculo.orden`.
  - Textos: "me contó"; "Toque y hable"; "pidió ver su resumen".
- **Decisiones** (interpretaciones tomadas, revisables):
  - "Nivel de alerta 0 o algún R" se modeló como `Sesion.regla_alerta`. El número 1–3 vive en `Alerta.nivel` para
    que el nombre no tenga dos significados.
  - Ya existía una tabla para guardar las alertas (`Alerta`); se le agregaron campos, no se creó otra.
  - Texto sin consentimiento: "Le notificaré a su familiar para que le ayude a activar de nuevo sus permisos". Se
    ajustó la redacción propuesta porque el familiar no puede modificar consentimientos (`03`); solo la persona los activa.
  - El aviso de permiso vencido sale de `Consentimiento.vence_en`, no de las sesiones, para no revelar si la persona platicó.
  - Al subir de nivel, la alerta se queda con quien la tiene en ese momento; no regresa a la persona 1.
  - Quien marca "No puedo atender" conserva la alerta en solo lectura.
  - Si la persona aprueba una solicitud de acceso, el familiar pasa a `aceptado` al final de la jerarquía.
  - Botón de demo "Ir al próximo vencimiento", porque los plazos ya no son múltiplos de 24 h.
  - Se agregan "colapso", "desesperad" y "síntoma" a la lista de lenguaje prohibido.
- **Decisiones pendientes** (para el equipo/docente):
  - Etiquetas visibles de nivel: propuestas "Conviene platicar pronto / Conviene actuar hoy / Atender cuanto antes".
  - Justificar ante el docente los plazos 24 h / 6 h / 1.5 h y la reducción de 1 h por salto, como se hizo con "3 de 5".
  - Estado del vínculo al **rechazar** una solicitud (propuesta: `revocado` con motivo).
  - Horario de cobertura de Coordinación: en el Escenario 2 la alerta le llega el lunes a las 20:05, fuera del
    horario lun–sáb 9:00–19:00. Falta definir qué muestra el sistema en ese caso.
  - Clasificador: coincidencia por palabra completa o prefijo, sin acentos; "gusto" aparece en dos señales;
    `confirmacion_si/no` quedan solo para confirmar la revocación por voz.
- **Pruebas**: no aplica (sin código). `check_lenguaje` no aplica (no existe `app/src`).
- **Uso de IA**: Claude Code con `prompts/P00_reconocimiento.md`. Generó el reconocimiento, las preguntas y la
  redacción de los cambios en `docs/`. El equipo respondió las preguntas y definió niveles, plazos y jerarquía.

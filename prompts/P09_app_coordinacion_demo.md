# P09 · App: Coordinación y Panel de demo

```
Fase 9.

1. Perfil Coordinación (docs/03 y docs/06 §A):
   - Lista de alertas en "Pendiente de seguimiento humano": ID seudónimo, nombre de pila,
     teléfono ficticio (solo en este estado), nivel en lenguaje simple, motivo, desde cuándo está
     pendiente, intentos previos.
   - Detalle: registrar "Intento de contacto" (no cierra), "Atendida" con nota, "Descartada"
     con motivo. Mostrar horario de cobertura y el texto "Este servicio no es de emergencia".
   - No mostrar tendencia ni señales (y la API debe negar ese acceso).
2. Panel de demo (solo si la API responde MODO=demo; acceso desde un ícono discreto en el login):
   - Reloj simulado visible en todas las pantallas como pequeña etiqueta "Hora de demo: …".
   - Botones +1 h, +24 h, +3 días, "Ir al próximo vencimiento" y "Reiniciar datos".
   - Cambio rápido de usuario sin volver al login.
   - Bitácora: tabla de eventos (fecha, alerta, de → a, actor, motivo) y eventos técnicos.

Verifica el escenario 2 completo de docs/05 en el navegador y descríbeme cada paso.
python ../tools/check_lenguaje.py src → 0 errores.
Muéstrame el plan antes de ejecutar.

IMPORTANTE (v2): incluye además las decisiones de docs/CAMBIOS_v2.md que aplican a esta fase: D5/D7 (R4 inminente arriba con contador de minutos; domicilio de emergencia; 'Registré llamada al 911'); Panel de demo: enlaces de activación simulados y 'Generar propuesta de ficha'. Si ya implementaste esta fase antes de v2, usa P12 en lugar de repetirla.
```

**Cómo verifico**: ensaya el Escenario 2 cronometrado (meta: menos de 3 minutos).

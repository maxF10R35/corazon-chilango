# P08 · App: familiar (B · Seguimiento y C · Decisión)

```
Fase 8. Pantallas del perfil familiar según docs/04 §3 (puntos 7 y 8). Referencias visuales:
vista_familiar.png y dashboard_oscuro.png, pero con TODAS las correcciones de docs/04 §1 y §2
(sin semáforo, sin puntajes, sin porcentajes de emoción, sin "en casa", sin "telemetría",
sin foto realista: avatar con iniciales).

1. B · Seguimiento:
   - Lista de alertas: fecha, motivo en lenguaje simple por regla
     (R1 "Pidió que le llamaran", R2 "Varias pláticas con señales de soledad o tristeza",
     R3 "Lleva 3 días sin platicar", R4 "Dijo algo que preocupa"), etiqueta del nivel en
     lenguaje simple (docs/04 §4; nunca los nombres internos), ChipEstado (texto + ícono),
     responsable actual y tiempo restante ("vence en 5 h").
   - Detalle: historial de eventos (quién, qué, cuándo), botones Llamé / Visité / Descarté /
     No puedo atender, con nota obligatoria para Descarté. Al abrir el detalle → POST /abrir.
     Si la alerta ya pasó a otra persona por vencimiento, se puede seguir atendiendo; si marcó
     "No puedo atender", solo lectura.
   - Aviso cuando se notificó al contacto alterno.
   - Si la persona revocó: solo "Carmen dejó de compartir el {fecha}", sin alertas ni tendencia.
   - Si el permiso venció: solo el aviso de permiso vencido con instrucciones (docs/04 §4).
   - Solicitud pendiente (Roberto): pantalla "Tu solicitud está pendiente" y nada más.
2. C · Decisión:
   - Tendencia de 7 días como fila de días con ícono + palabra de la señal del día, SIN confianza
     (o "Señal inconclusa"); NO gráfica de línea con valores. Resumen en texto del endpoint MIS,
     con la confianza.
   - Leyenda fija visible sin desplazar: "Resultado experimental. No es un diagnóstico."
   - "Días con plática: 5 de 7", "Alertas pendientes: 1".
   - Botones "Llamar a {nombre}" (tel: ficticio) y "Solicitar apoyo humano" (registra acción).
   - Medicamentos solo si hay permiso: "Tomas confirmadas hoy: 2 de 3".
3. Refresco: al enfocar la pantalla y cada 30 s (para ver cambios del reloj de demo).

Verifica el escenario 2 hasta el paso 3, el escenario 3 (paso 4, Elena) y el escenario 5.
python ../tools/check_lenguaje.py src → 0 errores.
Muéstrame el plan antes de ejecutar.

IMPORTANTE (v2): incluye además las decisiones de docs/CAMBIOS_v2.md que aplican a esta fase: D10 (pantalla de Contactos, alta con correo y apodos, atender R5) y D11 (pantalla de Ficha de conversación); alerta R4 con guía breve para el familiar. Si ya implementaste esta fase antes de v2, usa P12 en lugar de repetirla.
```

**Cómo verifico**: pon una captura de tu pantalla C junto a `vista_familiar.png` y revisa una por una las filas de
la tabla de docs/04 §1.

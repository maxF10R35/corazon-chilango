# P08 · App: familiar (B · Seguimiento y C · Decisión)

```
Fase 8. Pantallas del perfil familiar según docs/04 §3 (puntos 7 y 8). Referencias visuales:
vista_familiar.png y dashboard_oscuro.png, pero con TODAS las correcciones de docs/04 §1 y §2
(sin semáforo, sin puntajes, sin porcentajes de emoción, sin "en casa", sin "telemetría",
sin foto realista: avatar con iniciales).

1. B · Seguimiento:
   - Lista de alertas: fecha, motivo en lenguaje simple por regla
     (R1 "Pidió que le llamaran", R2 "Varias pláticas con señales de soledad o tristeza",
     R3 "Lleva 3 días sin platicar", R4 "Dijo algo que preocupa — prioridad alta"),
     ChipEstado (texto + ícono), responsable actual y tiempo restante ("vence en 18 h").
   - Detalle: historial de eventos (quién, qué, cuándo), botones Llamé / Visité / Descarté
     con nota obligatoria para Descarté. Al abrir el detalle → POST /abrir.
   - Aviso cuando se notificó al contacto alterno.
   - Si la persona revocó: "Carmen dejó de compartir el {fecha}" y alertas en Cerrada por revocación.
   - Solicitud pendiente (Roberto): pantalla "Tu solicitud está pendiente" y nada más.
2. C · Decisión:
   - Tendencia de 7 días como fila de días con ícono + palabra de la señal + confianza
     (o "inconcluso"); NO gráfica de línea con valores. Resumen en texto del endpoint MIS.
   - Leyenda fija visible sin desplazar: "Resultado experimental. No es un diagnóstico."
   - "Sesiones registradas: 5 de 7", "Alertas pendientes: 1".
   - Botones "Llamar a {nombre}" (tel: ficticio) y "Solicitar apoyo humano" (registra acción).
   - Medicamentos solo si hay permiso: "Tomas confirmadas hoy: 2 de 3".
3. Refresco: al enfocar la pantalla y cada 30 s (para ver cambios del reloj de demo).

Verifica el escenario 2 hasta el paso 3 y el escenario 5.
python ../tools/check_lenguaje.py src → 0 errores.
Muéstrame el plan antes de ejecutar.
```

**Cómo verifico**: pon una captura de tu pantalla C junto a `vista_familiar.png` y revisa una por una las filas de
la tabla de docs/04 §1.

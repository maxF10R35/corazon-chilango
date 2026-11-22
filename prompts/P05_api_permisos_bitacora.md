# P05 · API REST con permisos y bitácora

```
Fase 5. Expón el dominio como API para la app. Todas las rutas usan el usuario del encabezado
X-Demo-User y la función permisos.puede(); si no puede → 403 con mensaje en español.

Routers:
- /auth/demo        GET usuarios_demo (ya existe en /demo/usuarios; unifica sin romper).
- /personas/{id}    GET resumen para la propia persona (nombre de pila, permisos activos,
                    próximo recordatorio, pausa).
- /consentimientos  GET/PUT por tipo (solo la persona). PUT de compartir_familiar=false ejecuta revocación.
- /vinculos         GET (persona ve los suyos y solicitudes), POST solicitud (familiar),
                    PUT aprobar/rechazar (persona).
- /alertas          GET (según rol: cada familiar ve las que le llegaron por la jerarquía y las
                    sigue viendo tras el vencimiento; coordinación solo Pendiente de seguimiento
                    humano, y solo ahí el teléfono), GET /{id} con eventos,
                    POST /{id}/abrir (→ En revisión), POST /{id}/accion {tipo, nota}
                    (tipos de docs/02, incluido no_puedo_atender).
                    Antes de responder cualquier GET, ejecutar revisar_reloj(ahora).
                    Tras revocación o con permiso vencido: solo el aviso correspondiente.
- /mis/tendencia/{persona_id}   tendencia semanal descriptiva (docs/02 §1 MIS): por día
                    {fecha, señal, mostrar_como: "señal"|"inconcluso"} SIN confianza + resumen como
                    DATOS con confianza ({senal, dias, de: 7, confianza}); la frase la arma la app.
                    Sin números de puntaje.
- /mis/continuidad/{persona_id} y /mis/pendientes
- /medicamentos     GET (persona; familiar solo con permiso), POST confirmar toma.
- /demo/reloj       GET, POST {horas} adelantar, POST /demo/reloj/proximo-vencimiento;
                    /demo/reset; /demo/bitacora (eventos de alerta y técnicos).
                    Solo disponibles si MODO=demo.

Formato: respuestas con fechas ISO y datos para que la app arme las frases (p. ej. "segundos_restantes"
calculado con el reloj simulado). La API no redacta frases visibles (decisión del equipo en P05).

Pruebas: los casos de docs/03 "Casos que la demo debe probar" como pruebas de API (TestClient),
y el escenario 2 completo (Ana 6 h → Marco 5 h → Coordinación) usando /demo/reloj.

Al final genera docs/API.md con la lista de endpoints, rol que los usa y ejemplo de respuesta.
Muéstrame el plan antes de ejecutar.

IMPORTANTE (v2): incluye además las decisiones de docs/CAMBIOS_v2.md que aplican a esta fase: D5/D7 (avisos simultáneos en nivel 4; domicilio solo para Coordinación), D10 (endpoints de contactos, R5, activación con token), D11 (ficha: proponer, editar, confirmar), D12 (línea base), D14 (evolución de sesión). Si ya implementaste esta fase antes de v2, usa P12 en lugar de repetirla.
```

**Cómo verifico**: en /docs, con el encabezado `X-Demo-User: F-MARCO`, `GET /alertas` debe venir vacío hasta que
adelantes el reloj 6 h después de crear la R2 de Luis.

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
- /alertas          GET (según rol: principal ve las suyas; alterno solo las escaladas a él;
                    coordinación solo Pendiente de seguimiento humano), GET /{id} con eventos,
                    POST /{id}/abrir (→ En revisión), POST /{id}/accion {tipo, nota}.
                    Antes de responder cualquier GET, ejecutar revisar_vencimientos(ahora).
- /mis/tendencia/{persona_id}   tendencia semanal descriptiva (docs/02 §1 MIS): por día
                    {fecha, señal, confianza, mostrar_como: "señal"|"inconcluso"} + resumen en texto
                    ("Señales de tristeza en 3 de 7 días · confianza media"). Sin números de puntaje.
- /mis/continuidad/{persona_id} y /mis/pendientes
- /medicamentos     GET (persona; familiar solo con permiso), POST confirmar toma.
- /demo/reloj       GET, POST {horas} adelantar; /demo/reset; /demo/bitacora (eventos de alerta y técnicos).
                    Solo disponibles si MODO=demo.

Formato: respuestas con fechas ISO y además un campo "texto_relativo" en español
("vence en 18 h", "hace 2 días") calculado con el reloj simulado.

Pruebas: los 5 casos de docs/03 "Casos que la demo debe probar" como pruebas de API (TestClient),
y el escenario 2 completo (Ana → Marco → Coordinación) usando /demo/reloj.

Al final genera docs/API.md con la lista de endpoints, rol que los usa y ejemplo de respuesta.
Muéstrame el plan antes de ejecutar.
```

**Cómo verifico**: en /docs, con el encabezado `X-Demo-User: F-MARCO`, `GET /alertas` debe venir vacío hasta que
adelantes el reloj 24 h.

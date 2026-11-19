# P02 · Modelos de datos y semilla

```
Fase 2. Implementa el modelo de datos de docs/02_diccionario_datos.md §1 con SQLModel en api/app/models/
(un archivo por subsistema: crm.py, tps.py) y la carga de data/seed/.

Requisitos:
1. Entidades y campos EXACTAMENTE como en docs/02 §1. Estados y enumeraciones como Enum de Python.
   La entidad Sesion no tiene ningún campo de texto libre de conversación. Si crees que falta
   un campo, pregúntame antes de agregarlo.
2. app/domain/clock.py: reloj simulado con ahora(), adelantar(horas), fijar(fecha), reiniciar().
   Inicia en config_reglas.json["reloj_inicio"]. Ninguna otra parte del código usa datetime.now().
3. app/seed.py: cargar_semilla(session) que borra todo y carga seed.json resolviendo "hace_dias",
   "hora", "otorgado_hace_dias" y "vence_en_dias" contra el reloj. Ignora claves que empiezan con "_".
4. Endpoint POST /demo/reset (reinicia reloj y semilla) y GET /demo/usuarios (lista usuarios_demo).
5. Pruebas (tests/test_seed.py): conteos por entidad; Rosa sin consentimiento vigente; Roberto con
   vínculo solicitud_pendiente; Luis con 2 sesiones de soledad en sus últimas 4.

Muéstrame el plan antes de ejecutar. Al final corre pytest y enséñame el resultado.

IMPORTANTE (v2): incluye además las decisiones de docs/CAMBIOS_v2.md que aplican a esta fase: D10 (Familiar.correo y apodos; Vinculo v2 invitado → aceptado → autorizado, conservando `orden`; TokenActivacion), D11 (RasgoFicha), D13 (consentimientos aviso_en_crisis y domicilio_emergencia; contacto para momentos difíciles), D14 (señal de apertura y cierre). Esta fase ya está implementada: estos cambios se aplican con P12.
```

**Cómo verifico**: `POST /demo/reset` en /docs y luego `GET /demo/usuarios`. Abre `demo.db` con la extensión
SQLite de VS Code y confirma que `sesion` no tiene columnas de texto.

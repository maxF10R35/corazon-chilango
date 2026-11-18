# P03 · Dominio: reglas, máquina de estados y plazos (pruebas primero)

```
Fase 3. Implementa la lógica de dominio pura (sin FastAPI) en api/app/domain/ siguiendo
docs/01_proceso_y_reglas.md secciones 2, 3 y 4. Trabaja con pruebas primero (TDD).

Módulos:
1. estados.py — máquina de estados de la alerta.
   - transicionar(alerta, evento, actor, motivo, ahora) → valida que la transición exista en la
     tabla de docs/01 §3; si no, lanza TransicionInvalida. Siempre crea un EventoAlerta.
   - Las únicas transiciones automáticas (actor="sistema") son: Nueva→Notificada, vencimientos y
     revocación. Cualquier intento del sistema de pasar a Atendida debe fallar.
   - Cambio de responsable al escalar: principal → alterno → coordinación (docs/01 §3, casos sin
     alterno y sin consentimiento de escalamiento incluidos).
2. reglas.py — evaluar_reglas(persona, sesion_nueva, historial, intenciones, ahora, config)
   devuelve lista de alertas a crear (R1, R2, R3, R4) con prioridad. Lee umbrales de
   data/seed/config_reglas.json. Confianza baja nunca cuenta. No duplicar R2 abierta.
   R3 respeta pausa_hasta.
3. plazos.py — vence_en(alerta, ahora, config) y revisar_vencimientos(alertas, ahora) que aplica
   las transiciones por vencimiento en orden y es idempotente.
4. permisos.py — puede(actor, accion, recurso) con la matriz de docs/03.

Pruebas mínimas (tests/test_estados.py, test_reglas.py, test_plazos.py, test_permisos.py):
- Cada flecha de docs/01 §3 y al menos 5 transiciones inválidas.
- R2: 2 de 5 no dispara; 3 de 5 sí; 3 de 5 con una de confianza baja no; R2 abierta no se duplica.
- R3: 3 días sin sesión dispara; con pausa no; sin consentimiento no.
- R4 alta con plazo 2 h; vencimiento a las 2 h exactas.
- Escalamiento completo Ana → Marco → Coordinación con el reloj simulado.
- Revocación cierra todas las abiertas como "Cerrada por revocación".
- Cada celda de la matriz de permisos de docs/03.

Primero escribe las pruebas y muéstramelas; cuando las apruebe, implementa hasta que pasen.
No modifiques las pruebas para que pasen sin avisarme.
```

**Cómo verifico**: `pytest -q` en verde y lee 3 o 4 nombres de prueba al azar: deben leerse como reglas del negocio
("test_r2_no_cuenta_confianza_baja").

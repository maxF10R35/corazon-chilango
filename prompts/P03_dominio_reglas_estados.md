# P03 · Dominio: reglas, máquina de estados y plazos (pruebas primero)

```
Fase 3. Implementa la lógica de dominio pura (sin FastAPI) en api/app/domain/ siguiendo
docs/01_proceso_y_reglas.md secciones 2 a 7. Trabaja con pruebas primero (TDD).

Módulos:
1. estados.py — máquina de estados de la alerta.
   - transicionar(alerta, evento, actor, motivo, ahora) → valida que la transición exista en la
     tabla de docs/01 §5; si no, lanza TransicionInvalida. Siempre crea un EventoAlerta.
   - Las únicas transiciones automáticas (actor="sistema") son: Nueva→Notificada, vencimientos y
     revocación. Cualquier intento del sistema de pasar a Atendida debe fallar.
   - Cambio de responsable por la jerarquía (Vinculo.orden 1 → 2 → … → Coordinación) al vencer el
     plazo o con la acción "No puedo atender" (docs/01 §4; casos sin alterno y sin consentimiento
     de escalamiento incluidos). Las reasignaciones entre familiares siguen en "Sin respuesta".
   - Subir de nivel no cambia el estado: crea EventoAlerta con de_estado = a_estado.
2. clasificacion.py — moda por sesión y por día con sus desempates (docs/01 §2).
3. reglas.py — evaluar_reglas(persona, sesion_nueva, historial, intenciones, ahora, config)
   devuelve la regla cumplida y su nivel (R1/R3 → 1, R2 → 2, R4 → 3). Lee umbrales de
   data/seed/config_reglas.json. Confianza baja nunca cuenta. R2 cuenta días con plática.
   Una sola alerta abierta por persona: si ya hay una, sube de nivel (nunca baja) o se agrega como
   evidencia. R3 respeta pausa_hasta. Sin consentimiento no se crea ninguna alerta.
4. plazos.py — tolerancia(nivel, posicion), vence_en(alerta, ahora, config) y
   revisar_reloj(alertas, ahora) que aplica los vencimientos en orden, evalúa R3 y es idempotente.
5. permisos.py — puede(actor, accion, recurso) con la matriz de docs/03.

Pruebas mínimas (tests/test_estados.py, test_reglas.py, test_plazos.py, test_permisos.py,
test_clasificacion.py):
- Cada flecha de docs/01 §5 y al menos 5 transiciones inválidas.
- Moda: empate de etiquetas → la más reciente; empate de confianzas → la menor.
- R2: 2 de 5 días no dispara; 3 de 5 sí; 3 de 5 con uno de confianza baja no; 3 pláticas el mismo
  día cuentan como un solo día.
- Una sola alerta abierta: R4 sobre una R2 abierta la sube a nivel 3 y reinicia el plazo; R1 sobre
  una R2 abierta solo agrega evidencia.
- R3: 3 días sin sesión dispara; con pausa no; sin consentimiento no.
- Tolerancias: nivel 2 → 6 h, 5 h, 4 h; nivel 3 → 1.5 h, 30 min, 30 min (mínimo); vence a la hora
  exacta (ahora >= plazo).
- Escalamiento completo Ana (6 h) → Marco (5 h) → Coordinación con el reloj simulado.
- "No puedo atender" pasa al siguiente de inmediato y deja a quien lo marcó en solo lectura.
- Revocación cierra todas las abiertas como "Cerrada por revocación".
- Cada celda de la matriz de permisos de docs/03.

Primero escribe las pruebas y muéstramelas; cuando las apruebe, implementa hasta que pasen.
No modifiques las pruebas para que pasen sin avisarme.

IMPORTANTE (v2): incluye además las decisiones de docs/CAMBIOS_v2.md que aplican a esta fase: D4 (percepcion_de_carga cuenta como soledad media en R2), D5 (R4 alta = nivel 3, R4 inminente = nivel 4 con 15 min), D7 (R4 inminente llega a Pendiente de seguimiento humano con Coordinación por las mismas flechas en el mismo momento; acción llamo_911), D10 (R5 aparte, 72 h, no cuenta como la alerta abierta), primera persona distinta del orden 1 (familiar nombrado en R1, contacto difícil en R4 alta) y que la revocación no cierra una R4 abierta. Esta fase ya está implementada: estos cambios se aplican con P12.
```

**Cómo verifico**: `pytest -q` en verde y lee 3 o 4 nombres de prueba al azar: deben leerse como reglas del negocio
("test_r2_no_cuenta_confianza_baja").

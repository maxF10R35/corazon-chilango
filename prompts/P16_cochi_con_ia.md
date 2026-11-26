# P16 · Cochi con IA (Claude), voz más rápida y un guion con más variedad

```
Fase 16. Lee CLAUDE.md, docs/02, docs/04 §3–4, docs/08 §1–2 y §5–8, prompts/conversacion/ y
api/tests/eval/eval_modelos.py (P14 paso 0). Antes de codificar presenta un plan corto y espera aprobación.

A. Documentos: cómo entra la IA (docs/08 §2 y §6), la memoria de la plática y qué sale a Anthropic (docs/02),
   prompts de P16 y P17, backlog y decisiones. Sin código.
B. Guion con más variedad (para cuando la IA está apagada o falla): ⚙ 8 variantes por señal, para «inconcluso»,
   el respaldo y la respuesta sin consentimiento. Se rotan en orden, sin repetirse en la misma plática; la sesión
   solo recuerda qué número de frase toca. La primera variante es la de siempre. Revisión de lenguaje por filas.
C. Cochi con Claude Sonnet 5.5 y clasificador con Claude Haiku 5.5 (combinación B), con el SDK oficial:
   - nombres y apodos cambiados por fichas antes de enviar; ID aleatorio de sesión; nunca el ID real;
   - memoria de la plática: los últimos ⚙ 6 turnos (persona y Cochi), seudonimizados, solo en memoria; se borra al
     terminar o al purgar la sesión;
   - el léxico de crisis va antes que todo; en crisis solo textos aprobados; [CRISIS] y posible_crisis sensibilizan
     el léxico sin crear alerta (#30);
   - respaldo: si Claude tarda más de ⚙ 8 s, falla o el filtro de salida rechaza la respuesta, contesta el guion;
     si el clasificador con IA falla, el de palabras clave; si Cochi ofrece avisar por su cuenta (regla 5c), guion;
   - interruptor COCHI_IA apagado por omisión (la defensa usa el guion); la clave solo en api/.env;
   - pruebas con un cliente falso (sin costo) y pláticas con la API real con tope de gasto (⚙ US$3.50 en total,
     reporte fuera de git).
D. Voz de Cochi por oraciones (#34): la app pide y reproduce la primera oración mientras pide la siguiente. Meta: la
   primera palabra en menos de ⚙ 1.5 s.
E. Pruebas: pytest, jest, en pantalla; prueba en el celular por el túnel con IA y voz. Cierre con /revisar-lenguaje,
   /verificar-privacidad y /cerrar-fase.

Ningún texto de la plática se guarda en BD, registros ni archivos; a Anthropic solo sale texto seudonimizado.
```

**Cómo verifico**: una plática con Cochi con IA de punta a punta en el celular, con voz; con la IA apagada o sin
clave, la misma plática con el guion sin repetir frases; el léxico de crisis sigue en 33/33; `/verificar-privacidad`
sin hallazgos; el gasto real dentro del tope.

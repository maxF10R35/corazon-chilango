# P04 · Pipeline de sesión, conversación guionada y privacidad

```
Fase 4. Implementa el proceso de docs/01 §1 (pasos 1 a 5) para una conversación.

Componentes en api/app/conversation/ y api/app/domain/:
1. lexico_crisis.py — carga data/seed/lexico_crisis.json; detecta(texto) compara sin acentos y en
   minúsculas. Se evalúa en CADA turno, antes del clasificador, e independiente de él.
2. clasificador.py — interfaz Clasificador con método clasificar(texto) → (etiqueta, confianza,
   version). Implementación ClasificadorPalabrasClave con data/seed/lexico_clasificador.json y las
   reglas de confianza de su "_nota". Deja preparada (sin implementar) la clase ClasificadorLLM.
3. intenciones.py — detecta R1 (solicitud de aviso, sin pedir confirmación), revocar y
   confirmación sí/no (solo para confirmar la revocación por voz).
4. guion.py — ProveedorConversacion con implementación GuionDemo usando
   data/seed/conversacion_guion.json: saludo, respuesta según señal, temas para continuar,
   respuesta a R1, mensaje de apoyo R4, cierre, cierre sin consentimiento. El asistente nunca
   pregunta si debe avisar ni anuncia el aviso en la conversación.
5. sesiones.py (servicio):
   - iniciar(persona_id) → id de sesión en memoria + saludo + bandera consentimiento.
   - turno(sesion_id, texto) → respuesta del asistente + bandera `banner` (aviso discreto a la
     persona) si se creó o subió una alerta. Guarda en MEMORIA (dict del proceso) solo las
     etiquetas del turno, nunca el texto. Si R4 coincide: responde con el mensaje de apoyo y, solo
     con consentimiento, crea o sube la alerta a nivel 3 de inmediato. Si R1 coincide (con
     consentimiento): crea la alerta nivel 1 sin preguntar.
   - terminar(sesion_id) → si hay consentimiento: consolida la señal de la sesión por moda
     (docs/01 §2), crea Sesion en TPS con regla_alerta, evalúa R2, crea o sube la alerta y la pasa
     a Notificada; devuelve el cierre y `banner` si aplica. Si no hay consentimiento: solo
     EventoTecnico y el cierre sin consentimiento. Borra el estado en memoria.
   - Revocación por voz: confirmar y aplicar la revocación del dominio.
6. Endpoints: POST /sesiones/iniciar, POST /sesiones/{id}/turno, POST /sesiones/{id}/terminar.

Privacidad (obligatorio), tests/test_privacidad.py:
- Después de una conversación completa, busca la frase dicha en TODA la base (todas las tablas
  y columnas de texto) y en los logs capturados: no debe aparecer.
- El logging de FastAPI/uvicorn no debe registrar cuerpos de petición de /turno.
- Rosa (sin consentimiento): no se crea Sesion ni alerta (tampoco con una frase del léxico de
  crisis, que sí recibe el mensaje de apoyo); sí un EventoTecnico.

Pruebas de escenario (tests/test_escenarios.py): escenarios 1 y 3 de docs/05 a nivel de servicio.

Muéstrame el plan antes de ejecutar.

IMPORTANTE (v2): incluye además las decisiones de docs/CAMBIOS_v2.md que aplican a esta fase: D1 (Cochi), D2–D4 (reglas de contexto, malestar_fisico, sensibilizadores), D5–D6 (léxico por niveles y protocolo de crisis; comportarse igual que tools/eval_lexico_crisis.py), D9 (R1 inline sin ofrecer avisar, ver docs/01 §3), D10 (resolver familiar mencionado con apodos), D14, D15 (4 capas y filtro de salida). Si ya implementaste esta fase antes de v2, usa P12 en lugar de repetirla.
```

**Cómo verifico**: en /docs inicia sesión como P-0007, manda "Me siento solo, nadie me visita", termina y
consulta la tabla de alertas: debe existir una R2 nivel 2 `Notificada` a Ana. Luego corre `/verificar-privacidad`.

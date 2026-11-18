# P04 · Pipeline de sesión, conversación guionada y privacidad

```
Fase 4. Implementa el proceso de docs/01 §1 (pasos 1 a 5) para una conversación.

Componentes en api/app/conversation/ y api/app/domain/:
1. lexico_crisis.py — carga data/seed/lexico_crisis.json; detecta(texto) compara sin acentos y en
   minúsculas. Se evalúa en CADA turno, antes del clasificador, e independiente de él.
2. clasificador.py — interfaz Clasificador con método clasificar(texto) → (etiqueta, confianza,
   version). Implementación ClasificadorPalabrasClave con data/seed/lexico_clasificador.json y las
   reglas de confianza de su "_nota". Deja preparada (sin implementar) la clase ClasificadorLLM.
3. intenciones.py — detecta R1 (solicitud de aviso), revocar, confirmación sí/no.
4. guion.py — ProveedorConversacion con implementación GuionDemo usando
   data/seed/conversacion_guion.json: saludo, respuesta según señal, temas para continuar,
   confirmación de R1, mensaje de apoyo R4, cierre, cierre sin consentimiento.
5. sesiones.py (servicio):
   - iniciar(persona_id) → id de sesión en memoria + saludo + bandera consentimiento.
   - turno(sesion_id, texto) → respuesta del asistente. Guarda en MEMORIA (dict del proceso)
     solo las etiquetas del turno, nunca el texto. Si R4 coincide: crea la alerta alta de
     inmediato y responde con el mensaje de apoyo.
   - terminar(sesion_id) → si hay consentimiento: consolida la señal de la sesión (la de mayor
     confianza; empate → inconcluso), crea Sesion en TPS, evalúa reglas, crea alertas y las
     pasa a Notificada. Si no hay consentimiento: solo EventoTecnico. Borra el estado en memoria.
   - Revocación por voz: confirmar y aplicar la revocación del dominio.
6. Endpoints: POST /sesiones/iniciar, POST /sesiones/{id}/turno, POST /sesiones/{id}/terminar.

Privacidad (obligatorio), tests/test_privacidad.py:
- Después de una conversación completa, busca la frase dicha en TODA la base (todas las tablas
  y columnas de texto) y en los logs capturados: no debe aparecer.
- El logging de FastAPI/uvicorn no debe registrar cuerpos de petición de /turno.
- Rosa (sin consentimiento): no se crea Sesion ni alerta; sí un EventoTecnico.

Pruebas de escenario (tests/test_escenarios.py): escenarios 1 y 3 de docs/05 a nivel de servicio.

Muéstrame el plan antes de ejecutar.
```

**Cómo verifico**: en /docs inicia sesión como P-0007, manda "Me siento solo, nadie me visita", termina y
consulta la tabla de alertas: debe existir una R2 `Notificada`. Luego corre `/verificar-privacidad`.

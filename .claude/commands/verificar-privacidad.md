---
description: Audita que ningún texto de conversación se persista ni se exponga
---

Haz una auditoría de privacidad del repo según CLAUDE.md §3.1 y docs/02 ("Nunca se guarda").

1. Busca en `api/` cualquier lugar donde el texto de un turno pueda escribirse: modelos con campos
   de texto libre, `logger.*`, `print`, archivos, caché, respuestas de endpoints de familiar o
   coordinación, mensajes de excepción que incluyan el texto.
2. Busca en `app/` cualquier persistencia de burbujas de conversación (AsyncStorage,
   localStorage, SecureStore, estado global que sobreviva a la pantalla).
3. Corre `pytest -q api/tests/test_privacidad.py` y muestra el resultado.
4. Revisa que el ID que se enviaría al proveedor de voz sea el seudónimo y no el nombre.
5. Reporta: hallazgo · archivo:línea · riesgo · corrección propuesta. Si no hay hallazgos, dilo
   explícitamente y enumera qué revisaste.

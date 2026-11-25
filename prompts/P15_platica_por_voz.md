# P15 · Plática por voz: voz a texto con Whisper y voz de Cochi en el servidor

```
Fase 15. Lee CLAUDE.md, docs/02, docs/04 §3–4, docs/08 §2 y §8 y data/grabaciones (fuera de git).
Antes de codificar presenta un plan corto y espera aprobación.

A. Documentos: lo que cambia con la voz (docs/02, docs/04, docs/08 §8, CLAUDE.md §2 y regla 1), costos de la
   máquina con GPU y decisiones pendientes. Sin código.
B. Servicio de voz (contenedor aparte con GPU; CPU como respaldo): Whisper large-v3-turbo con faster-whisper y
   ffmpeg. El modelo se carga una vez; el audio solo vive en memoria; límites de duración y tamaño; sin
   registros. Pruebas con audio sintético.
C. API: POST /sesiones/{id}/turno-voz (audio → servicio de voz → el mismo turno de siempre); la respuesta incluye
   lo que se entendió. Pruebas de privacidad: ni archivos ni registros con audio o texto; errores sin texto.
D. App: «Toque y hable» graba con expo-audio (también en el navegador); termina al tocar de nuevo o tras ⚙ 4.5 s
   de silencio (máximo ⚙ 60 s); estados Escuchando → Pensando; lo entendido aparece como burbuja; escribir
   sigue disponible. Textos nuevos en es-MX.ts. Pruebas con jest.
E. Voz de Cochi en el servidor: muestras de modelos abiertos para que el equipo elija la más humana; la app
   reproduce el audio; respaldo con la voz del aparato.
F. Pruebas: en pantalla con un micrófono simulado; las frases del evaluador leídas en voz alta; el léxico de
   crisis después de transcribir; prueba en el celular por el túnel. Cierre con /revisar-lenguaje,
   /verificar-privacidad y /cerrar-fase.

Nunca se guarda audio ni texto de la plática, y ningún audio sale a servicios de otras empresas.
```

**Cómo verifico**: un turno por voz de punta a punta en el celular (hablar → burbuja con lo entendido → respuesta
hablada); `pytest` y `jest` en verde; el léxico de crisis detecta las frases de crisis después de transcribirlas;
`/verificar-privacidad` sin hallazgos de audio.

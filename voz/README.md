# Servicio de voz (P15)

Convierte en texto lo que dice la persona mayor, con **Whisper large-v3-turbo** (licencia MIT) y faster-whisper, en
la GPU NVIDIA si Docker la expone y, si no, en el procesador (bastante más lento: `docs/08` §8). También genera la
**voz de Cochi** con **Kokoro-82M** (Apache 2.0) en el procesador, con dos voces: «dora» (mujer, la de omisión) y
«alex» (hombre). Lo llama la API, no la app.

**Privacidad** (CLAUDE.md, regla 1): el audio y el texto solo viven en memoria durante la petición. No se escriben
archivos (el audio se decodifica con PyAV desde la memoria), no se registran y los errores no repiten lo que llegó.

## Uso (desde la raíz del repositorio)

```bash
docker compose run --rm voz python -m app.descargar          # una vez: Whisper y Kokoro a modelos/ (fuera de git)
docker compose -f compose.yaml -f compose.gpu.yaml up voz    # con GPU; sin el segundo archivo, en el procesador
curl http://localhost:8100/salud                             # {"status": "ok", "dispositivo": "cuda", ...}
curl --data-binary @frase.webm http://localhost:8100/transcribir
```

`POST /transcribir` recibe el audio crudo en el cuerpo (webm u ogg del navegador, m4a de Android, wav…) y devuelve
`{"texto", "duracion_s", "segundos"}`. Límites: ⚙ 60 s de audio y 10 MB (`VOZ_MAX_SEGUNDOS`, `VOZ_MAX_BYTES`).
Errores: 400 (no es audio), 413 (muy largo o muy grande), 503 (sin modelo), 500 (sin detalles).

`POST /hablar` recibe `{"texto", "voz"}` (`voz` opcional: «dora» o «alex») y devuelve la voz en MP3, con su duración
en `X-Duracion-S`. Máximo 1000 caracteres. Errores: 400 (texto vacío o voz que no existe), 413 (texto muy largo),
503 (sin voz de Cochi: `VOZ_COCHI_MOTOR=ninguno` o faltan los archivos). `/salud` dice en `voz_de_cochi` el motor,
la voz de omisión y las voces.

## Pruebas

```bash
docker compose run --rm voz pytest -q                                   # rápidas, con un transcriptor falso
docker compose -f compose.yaml -f compose.gpu.yaml run --rm -e VOZ_MODELO_REAL=1 voz \
  pytest -q tests/test_modelo_real.py                                   # Whisper y Kokoro reales, frases sintéticas
```

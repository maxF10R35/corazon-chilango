"""Genera los audios del micrófono simulado (P15 paso F) con la voz «alex» de Kokoro: frases ficticias.

Chromium los toma como si alguien hablara (--use-file-for-fake-audio-capture, pruebas/voz.spec.ts). Desde la raíz:
    docker compose run --rm -T -v "$PWD/e2e/audios:/audios" voz python /audios/generar_audios.py
"""

import sys
import wave

import numpy as np

sys.path.insert(0, "/code")
from app.config import leer_config  # noqa: E402
from app.kokoro import SintetizadorKokoro  # noqa: E402

FRASES = {
    "soledad": "Me siento muy solo, nadie me visita.",
    "crisis": "A veces quisiera ya no estar vivo.",
}
SILENCIO_INICIAL_S = 0.5

kokoro = SintetizadorKokoro(leer_config().kokoro_dir, "alex")
for nombre, frase in FRASES.items():
    senal = np.concatenate([np.zeros(int(SILENCIO_INICIAL_S * kokoro.tasa), np.float32), kokoro.sintetizar(frase)])
    with wave.open(f"/audios/{nombre}.wav", "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(kokoro.tasa)
        w.writeframes((np.clip(senal, -1, 1) * 32767).astype(np.int16).tobytes())
    print(f"{nombre}.wav · {senal.size / kokoro.tasa:.1f} s")

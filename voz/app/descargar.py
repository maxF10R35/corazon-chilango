"""Descarga los modelos del servicio de voz a la carpeta de modelos (fuera de git):
Whisper large-v3-turbo (1.6 GB) y Kokoro-82M con las voces «dora» y «alex» (unos 330 MB).

    docker compose run --rm voz python -m app.descargar
"""

import os

os.environ["HF_HUB_OFFLINE"] = "0"  # el servicio corre sin conexión; solo esta descarga la necesita

from pathlib import Path  # noqa: E402

from faster_whisper import download_model  # noqa: E402
from huggingface_hub import hf_hub_download  # noqa: E402

from .config import leer_config  # noqa: E402
from .kokoro import ARCHIVOS, REPOSITORIO  # noqa: E402

if __name__ == "__main__":
    config = leer_config()
    destino = Path(config.modelo_dir)
    if (destino / "model.bin").exists():
        print(f"Whisper ya está en {destino}.")
    else:
        destino.mkdir(parents=True, exist_ok=True)
        print("Whisper descargado en:", download_model("large-v3-turbo", output_dir=str(destino)))
    for archivo in ARCHIVOS:
        if (Path(config.kokoro_dir) / archivo).exists():
            continue
        hf_hub_download(REPOSITORIO, archivo, local_dir=config.kokoro_dir)
    print("Kokoro en:", config.kokoro_dir)

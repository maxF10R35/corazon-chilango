"""Descarga Whisper large-v3-turbo (1.6 GB) a la carpeta de modelos (fuera de git).

    docker compose run --rm voz python -m app.descargar
"""

from pathlib import Path

from faster_whisper import download_model

from .config import leer_config

if __name__ == "__main__":
    destino = Path(leer_config().modelo_dir)
    if (destino / "model.bin").exists():
        print(f"El modelo ya está en {destino}.")
    else:
        destino.mkdir(parents=True, exist_ok=True)
        print("Descargado en:", download_model("large-v3-turbo", output_dir=str(destino)))

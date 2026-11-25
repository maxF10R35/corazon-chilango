"""Kokoro-82M (Apache 2.0) en el procesador: la voz de Cochi que eligió el equipo el 25/11 (docs/08 §8).

Las dos voces comparten el mismo modelo (82 millones de parámetros); cada voz es un archivo de medio megabyte, así
que tener las dos no gasta más. Los archivos se descargan una vez a modelos/ (`python -m app.descargar`) y aquí se
leen sin conexión. PRIVACIDAD: Kokoro y misaki escriben mensajes con loguru; se apagan para que el texto de Cochi
nunca llegue a los registros.
"""

import threading
from pathlib import Path

import numpy as np

from .sintetizador import VozDesconocida

REPOSITORIO = "hexgrad/Kokoro-82M"
VOCES = {"dora": "ef_dora", "alex": "em_alex"}  # nombre en la app → archivo de Kokoro
ARCHIVOS = ("config.json", "kokoro-v1_0.pth", *(f"voices/{archivo}.pt" for archivo in VOCES.values()))
TASA = 24_000
HILOS = 4  # ⚙ núcleos del procesador para generar; deja libres los demás


class SintetizadorKokoro:
    motor = "kokoro-82m"
    tasa = TASA
    voces = tuple(VOCES)

    def __init__(self, carpeta: str, voz: str = "dora"):
        from loguru import logger

        for paquete in ("kokoro", "misaki"):
            logger.disable(paquete)
        import torch
        from kokoro import KModel, KPipeline

        base = Path(carpeta)
        faltan = [archivo for archivo in ARCHIVOS if not (base / archivo).exists()]
        if faltan:
            raise FileNotFoundError(f"Faltan archivos de Kokoro en {carpeta}: {', '.join(faltan)} (ver voz/README.md).")
        if voz not in VOCES:
            raise VozDesconocida(voz)
        torch.set_num_threads(HILOS)
        modelo = KModel(repo_id=REPOSITORIO, config=str(base / "config.json"), model=str(base / "kokoro-v1_0.pth"))
        self._tuberia = KPipeline(lang_code="e", repo_id=REPOSITORIO, model=modelo.eval())
        self._archivos = {nombre: str(base / "voices" / f"{archivo}.pt") for nombre, archivo in VOCES.items()}
        self.voz = voz
        self._candado = threading.Lock()  # una generación a la vez sobre el mismo modelo
        for nombre in VOCES:  # carga las voces y calienta
            self.sintetizar("Hola.", nombre)

    def sintetizar(self, texto: str, voz: str | None = None) -> np.ndarray:
        nombre = voz or self.voz
        if nombre not in self._archivos:
            raise VozDesconocida(nombre)
        with self._candado:
            partes = [
                np.asarray(audio, dtype=np.float32).reshape(-1)
                for _, _, audio in self._tuberia(texto, voice=self._archivos[nombre])
                if audio is not None
            ]
        return np.concatenate(partes) if partes else np.zeros(0, dtype=np.float32)

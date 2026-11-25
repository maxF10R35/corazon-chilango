"""Audios de la voz de Cochi listos para la app (P15 paso E).

La app pide la voz con POST /voz/cochi y la reproduce desde GET /voz/audio/{audio_id}: un enlace temporal que sirve
igual en el navegador y en el teléfono, sin archivos. PRIVACIDAD (CLAUDE.md, regla 1): el audio vive solo en la
memoria de la API, vence a los ⚙ 2 minutos y no se guarda el texto. Si la API se reinicia, se pierde (la app usa
entonces la voz del aparato).
"""

import secrets
import threading
import time
from collections import OrderedDict
from collections.abc import Callable

from .voz import AudioDeCochi

VIDA_S = 120.0  # ⚙ lo que tarda en vencer un audio
MAXIMO = 32  # ⚙ audios a la vez; se suelta el más viejo


class AlmacenDeAudios:
    def __init__(self, vida_s: float = VIDA_S, maximo: int = MAXIMO, tiempo: Callable[[], float] = time.monotonic):
        self._vida_s, self._maximo, self._tiempo = vida_s, maximo, tiempo
        self._audios: OrderedDict[str, tuple[float, AudioDeCochi]] = OrderedDict()
        self._candado = threading.Lock()

    def agregar(self, audio: AudioDeCochi) -> str:
        token = secrets.token_urlsafe(16)
        with self._candado:
            self._purgar()
            self._audios[token] = (self._tiempo() + self._vida_s, audio)
            while len(self._audios) > self._maximo:
                self._audios.popitem(last=False)
        return token

    def obtener(self, token: str) -> AudioDeCochi | None:
        """No se borra al leerlo: el reproductor puede pedirlo más de una vez mientras suena."""
        with self._candado:
            self._purgar()
            guardado = self._audios.get(token)
        return guardado[1] if guardado else None

    def cuantos(self) -> int:
        with self._candado:
            self._purgar()
            return len(self._audios)

    def vaciar(self) -> None:
        with self._candado:
            self._audios.clear()

    def _purgar(self) -> None:
        ahora = self._tiempo()
        for token in [t for t, (vence, _) in self._audios.items() if vence <= ahora]:
            del self._audios[token]


almacen = AlmacenDeAudios()

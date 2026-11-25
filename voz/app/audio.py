"""Decodificación del audio en memoria (CLAUDE.md, regla 1: el audio es temporal).

PyAV lee los bytes desde un BytesIO: así funcionan también los formatos que necesitan saltar dentro del archivo
(el m4a de Android), sin escribir nunca un archivo temporal. Sale una señal mono de 16 kHz, como la espera Whisper.
"""

import io

import av
import numpy as np

TASA = 16_000


class AudioInvalido(ValueError):
    """El cuerpo no es un audio que se pueda leer."""


class AudioDemasiadoLargo(ValueError):
    """La grabación pasa del máximo (⚙ 60 s)."""


def codificar_mp3(senal: np.ndarray, tasa: int, kbps: int = 64) -> bytes:
    """La voz de Cochi en MP3 (lo reproducen todos los navegadores y teléfonos), en memoria."""
    salida = io.BytesIO()
    with av.open(salida, mode="w", format="mp3") as contenedor:
        pista = contenedor.add_stream("libmp3lame", rate=tasa, layout="mono")
        pista.bit_rate = kbps * 1000
        muestras = np.clip(senal, -1.0, 1.0).astype(np.float32).reshape(1, -1)
        cuadro = av.AudioFrame.from_ndarray(muestras, format="flt", layout="mono")
        cuadro.rate = tasa
        for paquete in pista.encode(cuadro):
            contenedor.mux(paquete)
        for paquete in pista.encode(None):
            contenedor.mux(paquete)
    return salida.getvalue()


def decodificar(datos: bytes, max_segundos: float) -> np.ndarray:
    if not datos:
        raise AudioInvalido("No llegó audio.")
    limite = int(max_segundos * TASA)
    partes: list[np.ndarray] = []
    total = 0
    try:
        with av.open(io.BytesIO(datos), mode="r") as contenedor:
            pistas = [s for s in contenedor.streams if s.type == "audio"]
            if not pistas:
                raise AudioInvalido("El archivo no trae audio.")
            remuestreador = av.AudioResampler(format="flt", layout="mono", rate=TASA)
            for cuadro in contenedor.decode(pistas[0]):
                for salida in remuestreador.resample(cuadro):
                    muestras = salida.to_ndarray().reshape(-1)
                    total += muestras.size
                    if total > limite:
                        raise AudioDemasiadoLargo(f"La grabación pasa de {max_segundos:g} segundos.")
                    partes.append(muestras)
            for salida in remuestreador.resample(None):
                partes.append(salida.to_ndarray().reshape(-1))
    except (AudioInvalido, AudioDemasiadoLargo):
        raise
    except (av.error.FFmpegError, ValueError, OSError):
        raise AudioInvalido("No se pudo leer el audio.") from None
    senal = np.concatenate(partes).astype(np.float32) if partes else np.zeros(0, np.float32)
    if senal.size == 0:
        raise AudioInvalido("El audio está vacío.")
    if senal.size > limite:
        raise AudioDemasiadoLargo(f"La grabación pasa de {max_segundos:g} segundos.")
    return senal

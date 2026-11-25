"""Servicio de voz de Corazón Chilango (P15, docs/08 §8).

POST /transcribir recibe el audio crudo en el cuerpo (webm u ogg del navegador, m4a de Android, wav…) y devuelve el
texto. Lo llama la API, no la app. PRIVACIDAD (CLAUDE.md, regla 1): el audio y el texto solo viven en memoria
durante la petición; no se escriben archivos, no se registran y los errores no repiten lo que llegó.
"""

import logging
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse

from .audio import TASA, AudioDemasiadoLargo, AudioInvalido, decodificar
from .config import Config, leer_config
from .transcriptor import Transcriptor, TranscriptorWhisper

registro = logging.getLogger("voz")


def crear_app(config: Config | None = None, transcriptor: Transcriptor | None = None) -> FastAPI:
    config = config or leer_config()
    estado: dict[str, object] = {"transcriptor": transcriptor, "problema": None}

    @asynccontextmanager
    async def ciclo_de_vida(_app: FastAPI) -> AsyncIterator[None]:
        if estado["transcriptor"] is None:
            try:
                estado["transcriptor"] = await run_in_threadpool(
                    TranscriptorWhisper, config.modelo_dir, config.dispositivo
                )
            except Exception as error:  # el servicio arranca igual y lo dice en /salud
                estado["problema"] = f"{type(error).__name__}: {error}"
                registro.error("Servicio de voz sin modelo: %s", estado["problema"])
        yield

    app = FastAPI(title="Corazón Chilango · Voz", version="0.1.0", lifespan=ciclo_de_vida)

    def error(codigo: int, mensaje: str) -> JSONResponse:
        return JSONResponse(status_code=codigo, content={"detail": mensaje})

    @app.get("/salud")
    def salud() -> dict[str, object]:
        t = estado["transcriptor"]
        if t is None:
            return {"status": "sin_modelo", "problema": estado["problema"]}
        return {"status": "ok", "dispositivo": t.dispositivo, "modelo": t.modelo, "max_segundos": config.max_segundos}

    @app.post("/transcribir")
    async def transcribir(request: Request):
        t = estado["transcriptor"]
        if t is None:
            return error(503, "El servicio de voz no está listo.")
        declarado = request.headers.get("content-length")
        if declarado and declarado.isdigit() and int(declarado) > config.max_bytes:
            return error(413, "El audio es demasiado grande.")
        datos = await request.body()
        if len(datos) > config.max_bytes:
            return error(413, "El audio es demasiado grande.")
        try:
            senal = decodificar(datos, config.max_segundos)
        except AudioDemasiadoLargo:
            return error(413, f"La grabación pasa de {config.max_segundos:g} segundos.")
        except AudioInvalido:
            return error(400, "No se pudo leer el audio.")
        inicio = time.perf_counter()
        texto = await run_in_threadpool(t.transcribir, senal)
        return {
            "texto": texto,
            "duracion_s": round(senal.size / TASA, 2),
            "segundos": round(time.perf_counter() - inicio, 2),
        }

    @app.exception_handler(Exception)
    async def sin_detalles(_request: Request, _error: Exception) -> JSONResponse:
        return error(500, "Error del servicio de voz.")

    return app


app = crear_app()

"""Servicio de voz de Corazón Chilango (P15, docs/08 §8).

POST /transcribir recibe el audio crudo en el cuerpo (webm u ogg del navegador, m4a de Android, wav…) y devuelve el
texto. POST /hablar recibe el texto de Cochi y devuelve su voz en MP3. Los llama la API, no la app. PRIVACIDAD
(CLAUDE.md, regla 1): el audio y el texto solo viven en memoria durante la petición; no se escriben archivos, no se
registran y los errores no repiten lo que llegó.
"""

import logging
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel

from .audio import TASA, AudioDemasiadoLargo, AudioInvalido, codificar_mp3, decodificar
from .config import Config, leer_config
from .sintetizador import Sintetizador, VozDesconocida, cargar_sintetizador
from .transcriptor import Transcriptor, TranscriptorWhisper

registro = logging.getLogger("voz")


class Texto(BaseModel):
    texto: str
    voz: str | None = None  # p. ej. "dora" o "alex"; sin ella, la voz por omisión


def crear_app(
    config: Config | None = None, transcriptor: Transcriptor | None = None, sintetizador: Sintetizador | None = None
) -> FastAPI:
    config = config or leer_config()
    estado: dict[str, object] = {
        "transcriptor": transcriptor,
        "problema": None,
        "sintetizador": sintetizador,
        "problema_cochi": None,
    }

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
        if estado["sintetizador"] is None:
            try:
                estado["sintetizador"] = await run_in_threadpool(cargar_sintetizador, config)
            except Exception as error:  # sin voz de Cochi, la app usa la del aparato
                estado["problema_cochi"] = f"{type(error).__name__}: {error}"
                registro.error("Servicio de voz sin la voz de Cochi: %s", estado["problema_cochi"])
        yield

    app = FastAPI(title="Corazón Chilango · Voz", version="0.1.0", lifespan=ciclo_de_vida)

    def error(codigo: int, mensaje: str) -> JSONResponse:
        return JSONResponse(status_code=codigo, content={"detail": mensaje})

    def voz_de_cochi() -> dict[str, object] | None:
        s = estado["sintetizador"]
        return {"motor": s.motor, "voz": s.voz, "voces": list(s.voces)} if s is not None else None

    @app.get("/salud")
    def salud() -> dict[str, object]:
        t = estado["transcriptor"]
        if t is None:
            return {"status": "sin_modelo", "problema": estado["problema"], "voz_de_cochi": voz_de_cochi()}
        return {
            "status": "ok",
            "dispositivo": t.dispositivo,
            "modelo": t.modelo,
            "max_segundos": config.max_segundos,
            "voz_de_cochi": voz_de_cochi(),
        }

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

    @app.post("/hablar")
    async def hablar(cuerpo: Texto):
        """La voz de Cochi en MP3. `X-Duracion-S` dice cuánto dura, para que la app sepa qué esperar."""
        s = estado["sintetizador"]
        if s is None:
            return error(503, "La voz de Cochi no está lista.")
        texto = cuerpo.texto.strip()
        if not texto:
            return error(400, "No llegó texto.")
        if len(texto) > config.max_caracteres:
            return error(413, "El texto es demasiado largo.")
        try:
            senal = await run_in_threadpool(s.sintetizar, texto, cuerpo.voz)
        except VozDesconocida:
            return error(400, "Esa voz no existe.")
        if senal.size == 0:
            return error(500, "Error del servicio de voz.")
        mp3 = await run_in_threadpool(codificar_mp3, senal, s.tasa)
        return Response(mp3, media_type="audio/mpeg", headers={"X-Duracion-S": f"{senal.size / s.tasa:.2f}"})

    @app.exception_handler(RequestValidationError)
    async def sin_eco(_request: Request, _error: RequestValidationError) -> JSONResponse:
        """FastAPI repite lo que llegó (`input`) en los 422: aquí no, para que el texto de Cochi no regrese."""
        return error(422, "Falta el texto.")

    @app.exception_handler(Exception)
    async def sin_detalles(_request: Request, _error: Exception) -> JSONResponse:
        return error(500, "Error del servicio de voz.")

    return app


app = crear_app()

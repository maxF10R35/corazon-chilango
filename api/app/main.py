from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import APP_NAME, get_settings
from .db import crear_tablas
from .routers import (
    administracion,
    alertas,
    auth,
    contactos,
    coordinacion,
    demo,
    familiar,
    health,
    mis,
    personas,
    sesiones,
    voz,
)


@asynccontextmanager
async def ciclo_de_vida(_app: FastAPI) -> AsyncIterator[None]:
    crear_tablas()
    yield


async def errores_sin_texto(_request: Request, error: RequestValidationError) -> JSONResponse:
    """Privacidad: los errores de validación de FastAPI devuelven lo que se envió (`input`).
    Aquí se quita, para que el texto de un turno nunca regrese en una respuesta de error."""
    detalle = [
        {"loc": e.get("loc"), "msg": e.get("msg"), "type": e.get("type")} for e in error.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": detalle})


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title=f"{APP_NAME} · API", version="0.1.0", lifespan=ciclo_de_vida)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origenes,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(personas.router)
    app.include_router(familiar.router)
    app.include_router(contactos.router)
    app.include_router(alertas.router)
    app.include_router(coordinacion.router)
    app.include_router(mis.router)
    app.include_router(sesiones.router)
    app.include_router(voz.router)
    app.include_router(administracion.router)
    app.add_exception_handler(RequestValidationError, errores_sin_texto)
    if settings.modo == "demo":
        app.include_router(demo.router)
    return app


app = create_app()

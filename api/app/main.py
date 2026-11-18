from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import APP_NAME, get_settings
from .db import crear_tablas
from .routers import demo, health


@asynccontextmanager
async def ciclo_de_vida(_app: FastAPI) -> AsyncIterator[None]:
    crear_tablas()
    yield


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
    if settings.modo == "demo":
        app.include_router(demo.router)
    return app


app = create_app()

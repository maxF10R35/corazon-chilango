import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import APP_NAME, get_settings
from .db import crear_tablas, engine
from .domain import clock
from .routers import (
    administracion,
    alertas,
    auth,
    contactos,
    cuentas,
    coordinacion,
    demo,
    familiar,
    health,
    mis,
    personas,
    sesiones,
    voz,
)


registro = logging.getLogger("corazon.modo_real")


def registro_visible() -> None:
    """#68: uvicorn solo muestra sus propios registros; así también salen los de la app (`corazon.*`) desde INFO, como
    los avisos push que salieron y cuánto tardaron. Ninguno lleva nombres, teléfonos, tokens ni texto de pláticas."""
    app_registro = logging.getLogger("corazon")
    app_registro.setLevel(logging.INFO)
    if not any(getattr(h, "_corazon", False) for h in app_registro.handlers):
        salida = logging.StreamHandler()
        salida.setFormatter(logging.Formatter("%(levelname)s:     %(name)s · %(message)s"))
        salida._corazon = True  # type: ignore[attr-defined]  (para no agregarlo dos veces)
        app_registro.addHandler(salida)


def tarea_del_modo_real() -> None:
    """Una vuelta: revisa vencimientos y escalamientos con la hora real y, una vez al día, respalda la base."""
    from sqlmodel import Session

    from .servicios.reloj import revisar_y_guardar
    from .servicios.respaldos import respaldar

    settings = get_settings()
    with Session(engine) as db:
        revisar_y_guardar(db)
    respaldar(settings.database_url, settings.respaldos_dir, clock.ahora(), settings.respaldos_conservar)


async def _cada_minuto() -> None:
    while True:
        try:
            await asyncio.to_thread(tarea_del_modo_real)
        except Exception as error:  # sigue en la siguiente vuelta; solo el tipo de error, nunca datos
            registro.error("Falló la revisión del modo real: %s", type(error).__name__)
        await asyncio.sleep(get_settings().revision_cada_s)


@asynccontextmanager
async def ciclo_de_vida(_app: FastAPI) -> AsyncIterator[None]:
    crear_tablas()
    tarea = asyncio.create_task(_cada_minuto()) if get_settings().modo == "real" else None
    yield
    if tarea is not None:
        tarea.cancel()


async def errores_sin_texto(_request: Request, error: RequestValidationError) -> JSONResponse:
    """Privacidad: los errores de validación de FastAPI devuelven lo que se envió (`input`).
    Aquí se quita, para que el texto de un turno nunca regrese en una respuesta de error."""
    detalle = [
        {"loc": e.get("loc"), "msg": e.get("msg"), "type": e.get("type")} for e in error.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": detalle})


def create_app() -> FastAPI:
    registro_visible()
    settings = get_settings()
    app = FastAPI(title=f"{APP_NAME} · API", version="0.1.0", lifespan=ciclo_de_vida)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origenes,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(health.router)
    app.include_router(personas.router)
    app.include_router(familiar.router)
    app.include_router(alertas.router)
    app.include_router(coordinacion.router)
    app.include_router(mis.router)
    app.include_router(sesiones.router)
    app.include_router(voz.router)
    app.include_router(administracion.router)
    app.add_exception_handler(RequestValidationError, errores_sin_texto)
    if settings.modo == "real":
        # P21 (docs/01 §9): cuentas propias y hora real; sin usuarios de prueba ni Panel de demo (docs/03 caso 19).
        clock.usar_hora_real()
        app.include_router(cuentas.router)  # el código de invitación entra por /cuentas/invitacion, con su límite
    else:
        app.include_router(auth.router)
        app.include_router(contactos.router)  # el enlace de la demo (sin límite de intentos: solo datos de prueba)
        if settings.modo == "demo":
            app.include_router(demo.router)
    return app


app = create_app()

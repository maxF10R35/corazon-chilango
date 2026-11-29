from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app import models  # noqa: F401  (registra todas las tablas)
from app.db import get_session
from app.domain import clock
from app.main import create_app


@pytest.fixture(autouse=True)
def reloj_en_inicio() -> Iterator[None]:
    clock.reiniciar()
    yield
    clock.reiniciar()


@pytest.fixture(autouse=True)
def sin_ia_real(monkeypatch) -> None:
    """Las pruebas nunca llaman a la API real de Anthropic (cuesta): sin clave y con la IA apagada, aunque api/.env
    la tenga. Las pruebas de IA inyectan un cliente falso (tests/test_conversacion_ia.py)."""
    from app.config import get_settings
    from app.conversation import sesiones

    monkeypatch.setattr(get_settings(), "anthropic_api_key", "")
    monkeypatch.setattr(get_settings(), "cochi_ia", False)
    monkeypatch.setattr(sesiones.servicio.ia, "cochi_activa", False)
    monkeypatch.setattr(sesiones.servicio.ia, "clasificador_activo", False)


@pytest.fixture(autouse=True)
def sin_envios_reales(monkeypatch) -> Iterator[None]:
    """P23: las pruebas nunca mandan avisos push ni correos de verdad, aunque api/.env tenga Firebase y el correo
    configurados. Los envíos corren en el mismo hilo; las pruebas de P23 ponen un Firebase y un correo falsos."""
    from app.config import get_settings
    from app.servicios import correo, envios, push

    monkeypatch.setattr(get_settings(), "firebase_credenciales", "")
    monkeypatch.setattr(get_settings(), "smtp_servidor", "")
    monkeypatch.setattr(envios, "sincrono", True)
    push.usar(None)
    correo.usar(None)
    yield
    push.usar(None)
    correo.usar(None)


@pytest.fixture
def motor():
    motor = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    SQLModel.metadata.create_all(motor)
    yield motor
    motor.dispose()


@pytest.fixture
def session(motor) -> Iterator[Session]:
    with Session(motor) as sesion_bd:
        yield sesion_bd


@pytest.fixture
def cliente_demo(motor) -> Iterator[TestClient]:
    app = create_app()

    def sesion_de_prueba() -> Iterator[Session]:
        with Session(motor) as sesion_bd:
            yield sesion_bd

    app.dependency_overrides[get_session] = sesion_de_prueba
    yield TestClient(app)


@pytest.fixture
def bd(session):
    """Base en memoria con la semilla cargada y el reloj en reloj_inicio."""
    from app.seed import cargar_semilla

    cargar_semilla(session)
    return session


@pytest.fixture
def servicio():
    from app.conversation.sesiones import ServicioConversacion

    return ServicioConversacion()


@pytest.fixture
def cliente(motor, monkeypatch) -> Iterator[TestClient]:
    """API con base en memoria sembrada y un servicio de conversación nuevo."""
    from app.conversation.sesiones import ServicioConversacion
    from app.routers import sesiones as router_sesiones
    from app.seed import cargar_semilla

    with Session(motor) as sesion_bd:
        cargar_semilla(sesion_bd)
    monkeypatch.setattr(router_sesiones, "servicio", ServicioConversacion())
    from app.servicios import contactos

    contactos.vaciar_buzon()  # el buzón de correos simulados vive en memoria del proceso
    app = create_app()

    def sesion_de_prueba() -> Iterator[Session]:
        with Session(motor) as sesion_bd:
            yield sesion_bd

    app.dependency_overrides[get_session] = sesion_de_prueba
    yield TestClient(app)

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

"""Conexión a la base de datos. Los modelos se agregan en la fase 2 (P02)."""

from collections.abc import Iterator

from sqlmodel import Session, create_engine

from .config import get_settings

_url = get_settings().database_url
_connect_args = {"check_same_thread": False} if _url.startswith("sqlite") else {}

engine = create_engine(_url, connect_args=_connect_args)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session

"""Revisión del reloj guardada en la BD: vencimientos y R3 (docs/01 §6). Se llama antes de consultar alertas o
el MIS y al adelantar el reloj de la demo."""

from datetime import datetime

from sqlmodel import Session

from .. import repositorio as repo
from ..domain import clock
from ..domain.config_reglas import cargar_config
from ..domain.estados import VENCIBLES
from ..domain.plazos import ResultadoRevision, revisar_reloj, vence_en


def revisar_y_guardar(db: Session) -> ResultadoRevision:
    resultado = revisar_reloj(repo.cargar_contextos(db), clock.ahora(), cargar_config())
    for alerta, eventos in resultado.por_alerta:
        if alerta.id is None:
            db.add(alerta)
            db.flush()  # la R3 nueva recibe su id antes de ligarle sus eventos
        repo.guardar_eventos(db, alerta, eventos)
    db.commit()
    return resultado


def proximo_vencimiento(db: Session) -> datetime | None:
    config = cargar_config()
    fechas = [
        vence_en(alerta, config)
        for ctx in repo.cargar_contextos(db)
        for alerta in ctx.alertas
        if alerta.estado in VENCIBLES
    ]
    return min(fechas) if fechas else None

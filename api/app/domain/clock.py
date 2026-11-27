"""Reloj simulado (CLAUDE.md §2). Ninguna otra parte del código consulta la hora real.

Única excepción (P18): `ahora_real()`, para fechar las cifras de uso de la IA, porque el gasto ocurre en tiempo real
y el reloj de la demo salta días con el Panel.

Todas las fechas llevan zona horaria. La BD (SQLModel) las guarda en UTC; el reloj las da en
hora de la Ciudad de México (UTC−06:00, sin horario de verano desde 2022).
"""

from datetime import datetime, timedelta, timezone

ZONA_CDMX = timezone(timedelta(hours=-6), "CDMX")


def en_cdmx(fecha: datetime) -> datetime:
    """Expresa una fecha en hora de CDMX. Una fecha sin zona se toma como hora de CDMX."""
    if fecha.tzinfo is None:
        return fecha.replace(tzinfo=ZONA_CDMX)
    return fecha.astimezone(ZONA_CDMX)


class RelojSimulado:
    def __init__(self, inicio: datetime) -> None:
        self._inicio = en_cdmx(inicio)
        self._ahora = self._inicio

    @property
    def inicio(self) -> datetime:
        return self._inicio

    def ahora(self) -> datetime:
        return self._ahora

    def adelantar(self, horas: float) -> datetime:
        if horas < 0:
            raise ValueError("El reloj simulado solo avanza.")
        self._ahora += timedelta(hours=horas)
        return self._ahora

    def fijar(self, fecha: datetime) -> datetime:
        self._ahora = en_cdmx(fecha)
        return self._ahora

    def reiniciar(self) -> datetime:
        self._ahora = self._inicio
        return self._ahora


_reloj: RelojSimulado | None = None


def obtener_reloj() -> RelojSimulado:
    """Reloj único del proceso; arranca en config_reglas.json["reloj_inicio"]."""
    global _reloj
    if _reloj is None:
        from ..archivos_semilla import leer_json_semilla

        inicio = datetime.fromisoformat(leer_json_semilla("config_reglas.json")["reloj_inicio"])
        _reloj = RelojSimulado(inicio)
    return _reloj


def ahora() -> datetime:
    return obtener_reloj().ahora()


def ahora_real() -> datetime:
    """Hora real de CDMX. Solo para las cifras de uso de la IA (P18); las reglas usan siempre `ahora()`."""
    return datetime.now(ZONA_CDMX)


def adelantar(horas: float) -> datetime:
    return obtener_reloj().adelantar(horas)


def fijar(fecha: datetime) -> datetime:
    return obtener_reloj().fijar(fecha)


def reiniciar() -> datetime:
    return obtener_reloj().reiniciar()

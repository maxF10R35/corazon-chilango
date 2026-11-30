"""Indicadores de Coordinación (pieza 4 de la retroalimentación docente, P24, decisión #75).

MIS: se calculan desde TPS en cada consulta, sin guardar nada. Responden «¿funciona el servicio?»:

- **Atendidas en plazo**: de las alertas cerradas por una persona (Atendida o Descartada), las que se cerraron como
  Atendida antes de que venciera el plazo de quien la tenía. Si baja, revisar los plazos de `config_reglas.json`.
- **Tiempo medio de cierre**: minutos entre que se creó y que se cerró. Si supera el plazo del nivel, reforzar el aviso
  al familiar principal.
- **Llegan a Coordinación**: de las alertas creadas, las que pasaron por «Pendiente de seguimiento humano». Si sube,
  la red familiar no responde: invitar a sumar contactos o ampliar el horario de Coordinación.

Solo alertas de bienestar (R1–R4; R5 es una solicitud administrativa), en los últimos ⚙ 28 días, por nivel y por
semana. Con menos de ⚙ 5 alertas en una celda no se da la cifra: con tan pocas, podría señalar a una persona.
"""

from collections.abc import Callable, Iterable
from datetime import datetime, timedelta
from typing import Any

from ..models import Alerta
from ..models.enums import EstadoAlerta, NivelAlerta, Regla
from .clock import en_cdmx
from .config_reglas import ConfigReglas
from .plazos import vence_en

MINIMO = 5
DIAS = 28
SEMANAS = 4
CERRADAS_POR_PERSONA = (EstadoAlerta.ATENDIDA, EstadoAlerta.DESCARTADA)


def indicadores(
    alertas: Iterable[Alerta], a_coordinacion: set[int], ahora: datetime, config: ConfigReglas, dias: int = DIAS
) -> dict[str, Any]:
    """`a_coordinacion`: ids de las alertas que alguna vez estuvieron en «Pendiente de seguimiento humano»."""
    ahora = en_cdmx(ahora)
    bienestar = [a for a in alertas if a.regla != Regla.R5 and a.nivel is not None]
    cerradas = [a for a in bienestar if a.estado in CERRADAS_POR_PERSONA and a.cerrada_en is not None]

    def en_plazo(grupo: list[Alerta]) -> float | None:
        if len(grupo) < MINIMO:
            return None
        atendidas = sum(
            a.estado == EstadoAlerta.ATENDIDA and en_cdmx(a.cerrada_en) <= en_cdmx(vence_en(a, config)) for a in grupo
        )
        return round(atendidas / len(grupo), 2)

    def tiempo_medio(grupo: list[Alerta]) -> int | None:
        if len(grupo) < MINIMO:
            return None
        minutos = [(en_cdmx(a.cerrada_en) - en_cdmx(a.creada_en)).total_seconds() / 60 for a in grupo]
        return round(sum(minutos) / len(minutos))

    def llegan(grupo: list[Alerta]) -> float | None:
        if len(grupo) < MINIMO:
            return None
        return round(sum(a.id in a_coordinacion for a in grupo) / len(grupo), 2)

    def cifra(
        alertas_de: list[Alerta], fecha: Callable[[Alerta], datetime], calcular: Callable[[list[Alerta]], Any]
    ) -> dict[str, Any]:
        def entre(desde: datetime, hasta: datetime, nivel: NivelAlerta | None = None) -> list[Alerta]:
            return [
                a for a in alertas_de
                if desde < en_cdmx(fecha(a)) <= hasta and (nivel is None or a.nivel == nivel)
            ]

        inicio = ahora - timedelta(days=dias)
        return {
            "total": calcular(entre(inicio, ahora)),
            "por_nivel": {str(int(n)): calcular(entre(inicio, ahora, n)) for n in NivelAlerta},
            # De la semana más reciente a la más vieja.
            "por_semana": [
                calcular(entre(ahora - timedelta(days=7 * (i + 1)), ahora - timedelta(days=7 * i))) for i in range(SEMANAS)
            ],
        }

    return {
        "dias": dias,
        "minimo": MINIMO,
        "atendidas_en_plazo": cifra(cerradas, lambda a: a.cerrada_en, en_plazo),
        "tiempo_medio_cierre_min": cifra(cerradas, lambda a: a.cerrada_en, tiempo_medio),
        "llegan_a_coordinacion": cifra(bienestar, lambda a: a.creada_en, llegan),
    }

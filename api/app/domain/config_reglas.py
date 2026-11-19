"""Umbrales de las reglas leídos de data/seed/config_reglas.json (no se escriben en el código)."""

from dataclasses import dataclass
from functools import lru_cache
from typing import Any

from ..archivos_semilla import leer_json_semilla
from ..models.enums import Confianza, Etiqueta, NivelAlerta, Regla


@dataclass(frozen=True)
class ConfigReglas:
    r2_etiquetas: frozenset[Etiqueta]
    r2_minimo: int
    r2_ventana_dias: int
    r3_dias_sin_sesion: int
    r3_pausa_maxima_dias: int
    nivel_por_regla: dict[Regla, NivelAlerta]
    tolerancia_horas: dict[NivelAlerta, float]
    reduccion_por_salto_horas: float
    tolerancia_minima_horas: float
    confianza_que_cuenta: frozenset[Confianza]
    version_clasificador: str
    r4_nivel_alta: NivelAlerta
    r4_nivel_inminente: NivelAlerta
    r4_llama_911_tras_min: int
    r4_max_menciones_linea_vida: int
    r5_tolerancia_horas: float

    @classmethod
    def desde_json(cls, datos: dict[str, Any]) -> "ConfigReglas":
        niveles = datos["niveles"]
        nivel_por_regla = {
            Regla(regla): NivelAlerta(int(nivel))
            for nivel, definicion in niveles.items()
            for regla in definicion["reglas"]
        }
        return cls(
            r2_etiquetas=frozenset(Etiqueta(e) for e in datos["R2_patron"]["etiquetas"]),
            r2_minimo=datos["R2_patron"]["minimo"],
            r2_ventana_dias=datos["R2_patron"]["ventana_dias_con_platica"],
            r3_dias_sin_sesion=datos["R3_inactividad"]["dias_sin_sesion"],
            r3_pausa_maxima_dias=datos["R3_inactividad"]["pausa_maxima_dias"],
            nivel_por_regla=nivel_por_regla,
            tolerancia_horas={
                NivelAlerta(int(nivel)): definicion["tolerancia_horas"]
                for nivel, definicion in niveles.items()
            },
            reduccion_por_salto_horas=datos["escalamiento"]["reduccion_por_salto_horas"],
            tolerancia_minima_horas=datos["escalamiento"]["tolerancia_minima_horas"],
            confianza_que_cuenta=frozenset(Confianza(c) for c in datos["confianza_que_cuenta"]),
            version_clasificador=datos["version_clasificador"],
            r4_nivel_alta=NivelAlerta(datos["R4"]["nivel_alta"]),
            r4_nivel_inminente=NivelAlerta(datos["R4"]["nivel_inminente"]),
            r4_llama_911_tras_min=datos["R4"]["coordinacion_llama_911_tras_min"],
            r4_max_menciones_linea_vida=datos["R4"]["max_menciones_linea_vida"],
            r5_tolerancia_horas=datos["R5"]["tolerancia_horas"],
        )


@lru_cache
def cargar_config() -> ConfigReglas:
    return ConfigReglas.desde_json(leer_json_semilla("config_reglas.json"))

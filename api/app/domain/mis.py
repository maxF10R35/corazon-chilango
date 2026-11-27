"""MIS (docs/02 §1): tendencia, continuidad, línea base y evolución. Se calcula desde las sesiones; no se guarda.
Entrega datos sin redactar: la app arma las frases con es-MX.ts (decisión del equipo en P05).
Las sesiones marcadas "No era así" por la persona no cuentan.
"""

from collections import Counter
from collections.abc import Iterable
from datetime import date, datetime, timedelta
from typing import Any

from ..models import Sesion
from ..models.enums import Confianza, Etiqueta
from .clasificacion import dia_local, senales_por_dia
from .clock import en_cdmx

DIFICILES = frozenset({Etiqueta.TRISTEZA, Etiqueta.SOLEDAD, Etiqueta.INQUIETUD, Etiqueta.ENOJO})
POSITIVAS = frozenset({Etiqueta.TRANQUILIDAD, Etiqueta.ALEGRIA, Etiqueta.NOSTALGIA})
_RANGO = {Confianza.BAJA: 0, Confianza.MEDIA: 1, Confianza.ALTA: 2}
MALESTAR = "malestar_fisico"


def validas(sesiones: Iterable[Sesion]) -> list[Sesion]:
    return [s for s in sesiones if s.consentimiento_aplicado and not s.corregida_por_persona]


def semana(ahora: datetime) -> list[date]:
    """Los últimos 7 días calendario en CDMX, del más antiguo a hoy."""
    hoy = en_cdmx(ahora).date()
    return [hoy - timedelta(days=d) for d in range(6, -1, -1)]


def tendencia_semanal(sesiones: Iterable[Sesion], ahora: datetime) -> dict[str, Any]:
    dias = semana(ahora)
    por_dia = senales_por_dia(validas(sesiones))
    lista = []
    for d in dias:
        if d not in por_dia:
            lista.append({"fecha": d.isoformat(), "senal": None, "mostrar_como": "sin_platica"})
            continue
        etiqueta, _ = por_dia[d]
        inconclusa = etiqueta == Etiqueta.INCONCLUSO
        lista.append({"fecha": d.isoformat(), "senal": etiqueta.value, "mostrar_como": "inconcluso" if inconclusa else "senal"})
    return {"dias": lista, "resumen": _resumen([(d, *por_dia[d]) for d in dias if d in por_dia])}


def _resumen(dias: list[tuple[date, Etiqueta, Confianza]]) -> dict[str, Any] | None:
    """Señal predominante de la semana (empate → la más reciente) con la confianza por moda (empate → la menor)."""
    cuentan = [(d, e, c) for d, e, c in dias if e != Etiqueta.INCONCLUSO]
    if not cuentan:
        return None
    conteo = Counter(e for _, e, _ in cuentan)
    mayor = max(conteo.values())
    empatadas = {e for e, n in conteo.items() if n == mayor}
    senal = next(e for _, e, _ in reversed(cuentan) if e in empatadas)
    confianzas = Counter(c for _, e, c in cuentan if e == senal)
    mas = max(confianzas.values())
    confianza = min((c for c, n in confianzas.items() if n == mas), key=_RANGO.__getitem__)
    return {"senal": senal.value, "dias": mayor, "de": 7, "confianza": confianza.value}


def ultimos_dias(ahora: datetime, dias: int) -> list[date]:
    hoy = en_cdmx(ahora).date()
    return [hoy - timedelta(days=d) for d in range(dias - 1, -1, -1)]


def senales_periodo(sesiones: Iterable[Sesion], ahora: datetime, dias: int) -> dict[str, Any]:
    """P19, gráfica «Señales por día» del panel: la señal del día de los últimos `dias` (14 o 28), sin confianza
    (como las filas por día de la tendencia, decisión del 18/11)."""
    por_dia = senales_por_dia(validas(sesiones))
    lista = []
    for d in ultimos_dias(ahora, dias):
        if d not in por_dia:
            lista.append({"fecha": d.isoformat(), "senal": None, "mostrar_como": "sin_platica"})
            continue
        etiqueta, _ = por_dia[d]
        inconclusa = etiqueta == Etiqueta.INCONCLUSO
        lista.append({"fecha": d.isoformat(), "senal": etiqueta.value, "mostrar_como": "inconcluso" if inconclusa else "senal"})
    return {"dias": lista}


def continuidad_semanal(sesiones: Iterable[Sesion], ahora: datetime, semanas: int) -> dict[str, Any]:
    """P19, gráfica «Días con plática por semana»: bloques de 7 días hacia atrás desde hoy, del más antiguo al actual."""
    con_platica = {dia_local(s.inicio) for s in validas(sesiones)}
    dias = ultimos_dias(ahora, 7 * semanas)
    bloques = [dias[i : i + 7] for i in range(0, len(dias), 7)]
    return {
        "semanas": [
            {"desde": b[0].isoformat(), "hasta": b[-1].isoformat(), "dias_con_platica": len(set(b) & con_platica), "de": 7}
            for b in bloques
        ]
    }


def continuidad(sesiones: Iterable[Sesion], ahora: datetime) -> dict[str, int]:
    dias = set(semana(ahora))
    con_platica = {dia_local(s.inicio) for s in validas(sesiones)} & dias
    return {"dias_con_platica": len(con_platica), "de": 7}


def linea_base(sesiones: Iterable[Sesion], ahora: datetime, dias_minimos: int) -> dict[str, Any]:
    """Compara la última semana con el promedio semanal de los días anteriores (docs/02 §1, docs/09 §4).
    Se reporta "mas" o "menos" cuando la diferencia es de 1 día o más."""
    sesiones = validas(sesiones)
    todos = {dia_local(s.inicio) for s in sesiones}
    inicio_semana = semana(ahora)[0]
    previos = [d for d in todos if d < inicio_semana]
    if len(todos) < dias_minimos or not previos:
        return {"disponible": False, "cambios": []}
    semanas_previas = (inicio_semana - min(previos)).days / 7

    por_dia = senales_por_dia(sesiones)
    con_malestar = {dia_local(s.inicio) for s in sesiones if s.hubo_malestar_fisico}
    cambios = []
    for clave in [e.value for e in Etiqueta if e != Etiqueta.INCONCLUSO] + [MALESTAR]:
        if clave == MALESTAR:
            dias_con = con_malestar
        else:
            dias_con = {d for d, (e, _) in por_dia.items() if e.value == clave}
        esta = sum(1 for d in dias_con if d >= inicio_semana)
        habitual = round(sum(1 for d in dias_con if d < inicio_semana) / semanas_previas, 1)
        diferencia = esta - habitual
        if abs(diferencia) >= 1:
            cambios.append(
                {"senal": clave, "esta_semana": esta, "habitual": habitual, "cambio": "mas" if diferencia > 0 else "menos"}
            )
    return {"disponible": True, "cambios": cambios}


def evolucion(sesiones: Iterable[Sesion], ahora: datetime) -> dict[str, int]:
    """"La plática le ayudó en N de M": de las sesiones de la semana que empezaron con una señal difícil,
    cuántas terminaron con tranquilidad, alegría o nostalgia (D14)."""
    dias = set(semana(ahora))
    de_la_semana = [s for s in validas(sesiones) if dia_local(s.inicio) in dias]
    dificiles = [s for s in de_la_semana if s.senal_apertura in DIFICILES]
    return {"ayudo": sum(1 for s in dificiles if s.senal_cierre in POSITIVAS), "de": len(dificiles)}

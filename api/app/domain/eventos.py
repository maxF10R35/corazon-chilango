"""P19 (docs/02 §1, docs/04 §3 punto 8a): «Eventos de {nombre}» para el familiar principal. Se calcula, no se guarda.

Solo valores cerrados y datos que el familiar principal ya ve: fecha, tipo, señal del día de cada plática (sin
texto), estados y acciones de las alertas (sin notas ni motivos, que pueden llevar texto libre), permisos que se
otorgaron o retiraron, contactos autorizados o retirados y, con el permiso `medicamentos`, las tomas confirmadas.
Nunca lo que se platicó. La app arma las frases (es-MX.ts). Lógica pura.
"""

from collections.abc import Callable, Iterable
from datetime import date, datetime
from typing import Any

from ..models import AccionFamiliar, Alerta, EventoAlerta, Medicamento, Sesion, TomaMedicamento
from ..models.enums import Confianza, EstadoVinculo
from .clock import en_cdmx
from .contexto import ContextoPersona
from .mis import ultimos_dias

TIPOS = ("platica", "sin_platica", "alerta", "accion", "permiso", "contacto", "medicamento")


def _cuando(fecha: datetime) -> str:
    return en_cdmx(fecha).isoformat()


def _senal(s: Sesion) -> dict[str, Any]:
    if s.corregida_por_persona:
        return {"senal": None, "mostrar_como": "corregida"}  # ella dijo «No era así»: no se muestra la señal
    if s.confianza == Confianza.BAJA:
        return {"senal": s.etiqueta.value, "mostrar_como": "inconcluso"}
    # P19: con su confianza, como en el resto del panel (docs/04 §1); la baja se muestra como inconclusa.
    return {"senal": s.etiqueta.value, "mostrar_como": "senal", "confianza": s.confianza.value}


def eventos(
    ctx: ContextoPersona,
    ahora: datetime,
    dias: int,
    eventos_alerta: Iterable[EventoAlerta],
    quien: Callable[[str], dict[str, Any]],
    medicamentos: Iterable[Medicamento] = (),
    tomas: Iterable[TomaMedicamento] = (),
    con_medicamentos: bool = False,
) -> list[dict[str, Any]]:
    """Del más reciente al más antiguo. `quien(actor_id)` dice {tipo, nombre} sin datos de más."""
    periodo = ultimos_dias(ahora, dias)
    desde, hoy = periodo[0], periodo[-1]

    def en_periodo(fecha: datetime | None) -> bool:
        return fecha is not None and desde <= en_cdmx(fecha).date() <= hoy and fecha <= ahora

    salida: list[dict[str, Any]] = []
    sesiones = [s for s in ctx.sesiones if s.consentimiento_aplicado and en_periodo(s.inicio)]
    for s in sesiones:
        salida.append({"tipo": "platica", "fecha": _cuando(s.inicio), **_senal(s)})
    con_platica: set[date] = {en_cdmx(s.inicio).date() for s in sesiones}
    for d in periodo[:-1]:  # hoy todavía puede platicar
        if d not in con_platica:
            salida.append({"tipo": "sin_platica", "fecha": f"{d.isoformat()}T00:00:00-06:00", "dia": d.isoformat()})

    alertas: dict[int, Alerta] = {a.id: a for a in ctx.alertas}
    for e in eventos_alerta:
        alerta = alertas.get(e.alerta_id)
        if alerta is None or not en_periodo(e.fecha) or (e.de_estado == e.a_estado):
            continue  # las subidas de nivel y reasignaciones ya se ven en el estado
        salida.append({
            "tipo": "alerta", "fecha": _cuando(e.fecha), "alerta_id": alerta.id, "regla": alerta.regla.value,
            "nivel": int(alerta.nivel) if alerta.nivel is not None else None,
            "de_estado": e.de_estado.value if e.de_estado else None, "a_estado": e.a_estado.value, "quien": quien(e.actor_id),
        })
    for a in ctx.acciones:
        alerta = alertas.get(a.alerta_id)
        if alerta is None or not en_periodo(a.fecha):
            continue
        salida.append({
            "tipo": "accion", "fecha": _cuando(a.fecha), "alerta_id": alerta.id, "regla": alerta.regla.value,
            "accion": a.tipo.value, "quien": quien(a.actor_id),
        })

    for c in ctx.consentimientos:
        if c.vigente and en_periodo(c.otorgado_en):
            salida.append({"tipo": "permiso", "fecha": _cuando(c.otorgado_en), "permiso": c.tipo.value, "otorgado": True})
        if en_periodo(c.revocado_en):
            salida.append({"tipo": "permiso", "fecha": _cuando(c.revocado_en), "permiso": c.tipo.value, "otorgado": False})

    for v in ctx.vinculos:
        if v.estado in (EstadoVinculo.AUTORIZADO, EstadoVinculo.REVOCADO) and en_periodo(v.fecha_estado):
            salida.append({
                "tipo": "contacto", "fecha": _cuando(v.fecha_estado), "quien": quien(v.familiar_id),
                "parentesco": v.parentesco, "estado": v.estado.value,
            })

    if con_medicamentos:
        nombres = {m.id: m.nombre for m in medicamentos}
        for t in tomas:
            if t.confirmada and t.medicamento_id in nombres and en_periodo(t.fecha):
                salida.append({"tipo": "medicamento", "fecha": _cuando(t.fecha), "medicamento": nombres[t.medicamento_id]})

    return sorted(salida, key=lambda x: x["fecha"], reverse=True)

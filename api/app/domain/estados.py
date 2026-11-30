"""Máquina de estados de la alerta (docs/01 §5). Solo valida y aplica; quién puede actuar lo decide
permisos.py. Toda transición devuelve los EventoAlerta que la registran (nada se borra).

Las alertas recién creadas aún no tienen id: el servicio que las guarda asigna `alerta_id`
a sus eventos después de insertarlas.
"""

from collections.abc import Collection, Sequence
from datetime import datetime
from enum import StrEnum

from ..models import Alerta, EventoAlerta
from ..models.enums import EstadoAlerta, NivelAlerta, Regla, TipoResponsable
from .cadena import Responsable
from .contexto import ESTADOS_ABIERTOS

SISTEMA = "sistema"


class EventoTransicion(StrEnum):
    NOTIFICAR = "notificar"
    ABRIR = "abrir"
    ATENDER = "atender"  # Llamé / Visité
    DESCARTAR = "descartar"
    VENCER = "vencer"
    NO_PUEDO_ATENDER = "no_puedo_atender"
    REVOCAR = "revocar"
    SUBIR_NIVEL = "subir_nivel"
    # R4 inminente: toda la familia queda notificada y la toma Coordinación de inmediato.
    # No es un estado nuevo: recorre Sin respuesta → Pendiente de seguimiento humano en el mismo momento.
    ESCALAR_A_COORDINACION = "escalar_a_coordinacion"
    # «Solicitar apoyo humano» (decisión del equipo en P08): mismas flechas, pero solo la recibe Coordinación;
    # la posición en la cadena no cambia, así que nadie más de la familia queda como que «ya la recibió».
    APOYO_HUMANO = "apoyo_humano"


class TransicionInvalida(Exception):
    pass


E = EstadoAlerta
Ev = EventoTransicion

CON_ACCION_HUMANA = frozenset(
    {E.NOTIFICADA, E.EN_REVISION, E.SIN_RESPUESTA, E.PENDIENTE_SEGUIMIENTO_HUMANO}
)
VENCIBLES = frozenset({E.NOTIFICADA, E.EN_REVISION, E.SIN_RESPUESTA})

_ORIGENES: dict[EventoTransicion, frozenset[EstadoAlerta]] = {
    Ev.NOTIFICAR: frozenset({E.NUEVA}),
    Ev.ABRIR: frozenset({E.NOTIFICADA}),
    Ev.ATENDER: CON_ACCION_HUMANA,
    Ev.DESCARTAR: CON_ACCION_HUMANA,
    Ev.VENCER: VENCIBLES,
    Ev.NO_PUEDO_ATENDER: VENCIBLES,
    Ev.REVOCAR: ESTADOS_ABIERTOS,
    Ev.SUBIR_NIVEL: ESTADOS_ABIERTOS,
    Ev.ESCALAR_A_COORDINACION: VENCIBLES,
    Ev.APOYO_HUMANO: VENCIBLES,
}
_SOLO_SISTEMA = frozenset({Ev.NOTIFICAR, Ev.VENCER, Ev.SUBIR_NIVEL, Ev.ESCALAR_A_COORDINACION, Ev.APOYO_HUMANO})
_SOLO_PERSONAS = frozenset({Ev.ABRIR, Ev.ATENDER, Ev.DESCARTAR, Ev.NO_PUEDO_ATENDER})


def nuevo_evento(
    alerta: Alerta,
    de_estado: EstadoAlerta | None,
    a_estado: EstadoAlerta,
    actor_id: str,
    fecha: datetime,
    motivo: str | None = None,
) -> EventoAlerta:
    return EventoAlerta(
        alerta_id=alerta.id,
        de_estado=de_estado,
        a_estado=a_estado,
        fecha=fecha,
        actor_id=actor_id,
        motivo=motivo,
    )


def ultimo_familiar(cadena: Sequence[Responsable]) -> int:
    """Posición del último familiar de la cadena (-1 si no hay). En R4 alta con Coordinación como contacto difícil la
    cadena empieza con Coordinación ([Coordinación, orden 1, orden 2…]): no basta contar familiares."""
    return max((i for i, r in enumerate(cadena) if r.tipo == TipoResponsable.FAMILIAR), default=-1)


def pasa_a_la_familia(alerta: Alerta, cadena: Sequence[Responsable]) -> bool:
    """#70 (prueba del 29/11): una R4 alta que fue directo a Coordinación (su contacto para momentos difíciles) y que
    Coordinación no ha cerrado vence como cualquier otra: pasa al orden 1 y sigue la jerarquía. Solo desde la primera
    posición: cuando vuelve a Coordinación después del último familiar, ahí se queda."""
    return (
        alerta.estado == E.PENDIENTE_SEGUIMIENTO_HUMANO
        and alerta.regla == Regla.R4
        and alerta.nivel == NivelAlerta.TRES
        and alerta.posicion_cadena == 0
        and bool(cadena)
        and cadena[0].tipo == TipoResponsable.COORDINACION
        and ultimo_familiar(cadena) > 0
    )


def transicionar(
    alerta: Alerta,
    evento: EventoTransicion,
    actor_id: str,
    ahora: datetime,
    *,
    motivo: str | None = None,
    cadena: Sequence[Responsable] = (),
    nivel: NivelAlerta | None = None,
    saltar: Collection[str] = (),
) -> list[EventoAlerta]:
    """`saltar` (#69): familiares que ya marcaron «No puedo atender»; al pasar la alerta no se les asigna."""
    origen = alerta.estado
    if origen not in _ORIGENES[evento] and not (evento == Ev.VENCER and pasa_a_la_familia(alerta, cadena)):
        raise TransicionInvalida(f"No se puede '{evento}' una alerta en estado '{origen}'.")
    if evento in _SOLO_SISTEMA and actor_id != SISTEMA:
        raise TransicionInvalida(f"'{evento}' solo lo aplica el sistema.")
    if evento in _SOLO_PERSONAS and actor_id == SISTEMA:
        raise TransicionInvalida("El sistema nunca atiende, descarta ni abre una alerta.")

    match evento:
        case Ev.NOTIFICAR:
            return [_cambiar(alerta, E.NOTIFICADA, actor_id, ahora, motivo)]
        case Ev.ABRIR:
            return [_cambiar(alerta, E.EN_REVISION, actor_id, ahora, motivo)]
        case Ev.ATENDER:
            return [_cerrar(alerta, E.ATENDIDA, actor_id, ahora, motivo)]
        case Ev.DESCARTAR:
            if not (motivo and motivo.strip()):
                raise TransicionInvalida("Descartar exige un motivo.")
            return [_cerrar(alerta, E.DESCARTADA, actor_id, ahora, motivo)]
        case Ev.REVOCAR:
            return [_cerrar(alerta, E.CERRADA_POR_REVOCACION, actor_id, ahora, motivo)]
        case Ev.SUBIR_NIVEL:
            return [_subir_nivel(alerta, nivel, ahora, motivo)]
        case Ev.VENCER:
            base = motivo or f"Venció el plazo de {alerta.responsable_id}"
            if origen == E.PENDIENTE_SEGUIMIENTO_HUMANO:
                base = motivo or "Coordinación no confirmó contacto en su plazo"
            return _pasar_al_siguiente(alerta, actor_id, ahora, cadena, base, saltar)
        case Ev.NO_PUEDO_ATENDER:
            base = f"{actor_id} no puede atender"
            return _pasar_al_siguiente(alerta, actor_id, ahora, cadena, base, saltar)
        case Ev.ESCALAR_A_COORDINACION:
            # Todos los familiares de la cadena quedan como "ya la recibieron".
            alerta.posicion_cadena = ultimo_familiar(cadena)
            base = motivo or "Aviso simultáneo a la familia y a Coordinación"
            return _pasar_al_siguiente(alerta, actor_id, ahora, cadena, base)
        case Ev.APOYO_HUMANO:
            return _apoyo_humano(alerta, actor_id, ahora, cadena, motivo or "Apoyo humano solicitado")
    raise TransicionInvalida(f"Evento desconocido: {evento}")  # pragma: no cover


def _cambiar(
    alerta: Alerta, destino: EstadoAlerta, actor_id: str, ahora: datetime, motivo: str | None
) -> EventoAlerta:
    origen = alerta.estado
    alerta.estado = destino
    return nuevo_evento(alerta, origen, destino, actor_id, ahora, motivo)


def _cerrar(
    alerta: Alerta, destino: EstadoAlerta, actor_id: str, ahora: datetime, motivo: str | None
) -> EventoAlerta:
    alerta.cerrada_en = ahora
    alerta.cerrada_por = actor_id
    alerta.motivo_cierre = motivo
    return _cambiar(alerta, destino, actor_id, ahora, motivo)


def _subir_nivel(
    alerta: Alerta, nivel: NivelAlerta | None, ahora: datetime, motivo: str | None
) -> EventoAlerta:
    if nivel is None or nivel <= alerta.nivel:
        raise TransicionInvalida("El nivel de una alerta solo sube.")
    alerta.nivel = NivelAlerta(nivel)
    alerta.inicio_responsable = ahora  # el plazo se reinicia con la tolerancia del nuevo nivel
    texto = f"Sube a nivel {int(nivel)}" + (f": {motivo}" if motivo else "")
    return nuevo_evento(alerta, alerta.estado, alerta.estado, SISTEMA, ahora, texto)


def _asignar(
    alerta: Alerta, responsable: Responsable | None, posicion: int, ahora: datetime
) -> None:
    alerta.responsable_tipo = responsable.tipo if responsable else None
    alerta.responsable_id = responsable.id if responsable else None
    alerta.posicion_cadena = posicion
    alerta.inicio_responsable = ahora


def _pasar_al_siguiente(
    alerta: Alerta,
    actor_id: str,
    ahora: datetime,
    cadena: Sequence[Responsable],
    base: str,
    saltar: Collection[str] = (),
) -> list[EventoAlerta]:
    if not cadena:
        raise TransicionInvalida("Para pasar la alerta se necesita la jerarquía de contactos.")
    siguiente = alerta.posicion_cadena + 1
    saltados = []
    while siguiente < len(cadena) and cadena[siguiente].tipo == TipoResponsable.FAMILIAR and cadena[siguiente].id in saltar:
        saltados.append(cadena[siguiente].id)
        siguiente += 1
    if saltados:
        base = f"{base}; se salta a {', '.join(saltados)} (marcó que no puede atender)"
    responsable = cadena[siguiente] if siguiente < len(cadena) else None

    if responsable is not None and responsable.tipo == TipoResponsable.FAMILIAR:
        _asignar(alerta, responsable, siguiente, ahora)
        return [_cambiar(alerta, E.SIN_RESPUESTA, actor_id, ahora, f"{base}; pasa a {responsable.id}")]

    # Ya no quedan familiares: Coordinación o, sin consentimiento de escalamiento, nadie.
    vuelve = responsable is None and cadena[0].tipo == TipoResponsable.COORDINACION
    if vuelve:
        # #70: la cadena empezó con Coordinación (contacto difícil); después del último familiar vuelve a ella y,
        # como la posición queda al final, ya no pasa a nadie más y todos los familiares cuentan como avisados.
        responsable, siguiente = cadena[0], len(cadena)
    eventos = []
    if alerta.estado != E.SIN_RESPUESTA:
        eventos.append(_cambiar(alerta, E.SIN_RESPUESTA, actor_id, ahora, base))
    _asignar(alerta, responsable, siguiente, ahora)
    if vuelve:
        motivo = f"{base}; vuelve a Coordinación ({responsable.id})"
    elif responsable is not None:
        motivo = f"{base}; pasa a Coordinación ({responsable.id})"
    else:
        motivo = f"{base}; sin consentimiento de escalamiento a Coordinación, queda sin asignar"
    eventos.append(_cambiar(alerta, E.PENDIENTE_SEGUIMIENTO_HUMANO, actor_id, ahora, motivo))
    return eventos


def _apoyo_humano(
    alerta: Alerta, actor_id: str, ahora: datetime, cadena: Sequence[Responsable], base: str
) -> list[EventoAlerta]:
    """Sin respuesta → Pendiente con Coordinación como responsable, sin mover la posición en la cadena."""
    coordinacion = next((r for r in cadena if r.tipo == TipoResponsable.COORDINACION), None)
    if coordinacion is None:
        raise TransicionInvalida("Sin consentimiento de escalamiento no hay Coordinación a quien pasarla.")
    eventos = []
    if alerta.estado != E.SIN_RESPUESTA:
        eventos.append(_cambiar(alerta, E.SIN_RESPUESTA, actor_id, ahora, base))
    alerta.responsable_tipo, alerta.responsable_id = coordinacion.tipo, coordinacion.id
    alerta.inicio_responsable = ahora
    eventos.append(
        _cambiar(alerta, E.PENDIENTE_SEGUIMIENTO_HUMANO, actor_id, ahora, f"{base}; pasa a Coordinación ({coordinacion.id})")
    )
    return eventos


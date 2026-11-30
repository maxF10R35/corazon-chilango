"""Persona mayor y su CRM (docs/02, docs/03): resumen, pausa, configuración inicial, consentimientos, vínculos,
contactos, medicamentos, señales y ficha.
Todas las rutas pasan por permisos.puede(); la API entrega datos y la app arma las frases."""

import re
from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlmodel import select

from .. import repositorio as repo
from ..archivos_semilla import leer_json_semilla
from ..config import get_settings
from ..domain import clock
from ..domain.config_reglas import cargar_config
from ..domain.correo import normalizar_correo
from ..domain.consentimientos import configuracion_pendiente, declinar, otorgar, revocar, ultimo_por_tipo
from ..domain.familiares import CasoMencion, resolver_mencion
from ..domain.medicamentos import (
    CambioDeMedicamentoInvalido,
    cambiar_estado,
    fijar_estado,
    proximo_recordatorio,
    tomas_de_hoy,
    validar_nombre,
)
from ..domain.permisos import Accion, puede
from ..domain.reglas import Disparo, aplicar_disparo, evaluar_reglas
from ..domain.revocacion import revocar_compartir
from ..domain.telefono import normalizar_telefono
from ..domain.vinculos import CambioInvalido, Decision, decidir
from ..models import (
    Alerta,
    EventoTecnico,
    Familiar,
    Medicamento,
    Persona,
    RasgoFicha,
    Sesion,
    TomaMedicamento,
    Vinculo,
)
from ..models.enums import (
    CampoFicha,
    EstadoMedicamento,
    EstadoRasgo,
    EstadoVinculo,
    OrigenRasgo,
    Regla,
    TipoConsentimiento,
    TipoEventoTecnico,
    TipoResponsable,
)
from ..servicios import alertas as servicio_alertas
from ..servicios import contactos, correo
from ..servicios.reloj import revisar_y_guardar
from .dependencias import BD, ActorActual, contexto, exigir, recurso
from .formato import iso

router = APIRouter(prefix="/personas", tags=["persona y CRM"])



# --- Resumen y pausa ---------------------------------------------------------------------------------


@router.get("/{persona_id}")
def resumen(persona_id: str, actor: ActorActual, db: BD) -> dict[str, Any]:
    """Pantalla A: nombre, permisos activos, próximo recordatorio y pausa (solo la propia persona)."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.VER_RESUMEN_PERSONA, recurso(ctx))
    ahora = clock.ahora()
    recordatorio = None
    if ctx.vigente(TipoConsentimiento.MEDICAMENTOS, ahora):
        meds = db.exec(select(Medicamento).where(Medicamento.persona_id == persona_id)).all()
        proximo = proximo_recordatorio(meds, ahora)
        if proximo:
            medicamento, cuando = proximo
            hoy = clock.en_cdmx(ahora).date()
            tomas = db.exec(select(TomaMedicamento).where(TomaMedicamento.medicamento_id == medicamento.id)).all()
            es_hoy = clock.en_cdmx(cuando).date() == hoy
            confirmada = es_hoy and any(t.confirmada and clock.en_cdmx(t.fecha).date() == hoy for t in tomas)
            recordatorio = {
                "medicamento_id": medicamento.id,
                "medicamento": medicamento.nombre,
                "hora": medicamento.hora.strftime("%H:%M"),
                "cuando": iso(cuando),
                "es_hoy": es_hoy,
                "confirmada": confirmada,
            }
    return {
        "id": ctx.persona_id,
        "nombre": repo.nombre_para_cochi(db, ctx.persona),
        "nombre_pila": ctx.persona.nombre_pila,
        "permisos_activos": [t.value for t in TipoConsentimiento if ctx.vigente(t, ahora)],
        "proximo_recordatorio": recordatorio,
        "pausa_hasta": iso(ctx.persona.pausa_hasta) if ctx.persona.pausa_hasta and ctx.persona.pausa_hasta > ahora else None,
        "configuracion_pendiente": configuracion_pendiente(ctx.consentimientos),
        "contacto_dificil": _contacto_dificil(db, ctx.persona),
        "domicilio_emergencia": ctx.persona.domicilio_emergencia,
    }


class Pausa(BaseModel):
    """Por fecha (`hasta`) o por días (`dias`, P07): con días la fecha la pone el reloj simulado."""

    hasta: datetime | None = None
    dias: int | None = Field(default=None, ge=1, le=14)


@router.put("/{persona_id}/pausa")
def pausar(persona_id: str, pausa: Pausa, actor: ActorActual, db: BD) -> dict[str, Any]:
    """"Pausa / estoy de viaje": R3 no se dispara mientras dure (máx. 14 días, docs/01 §3)."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.MODIFICAR_PAUSA, recurso(ctx))
    ahora = clock.ahora()
    if pausa.hasta is not None and pausa.dias is not None:
        raise HTTPException(422, "Indique la fecha o los días, no los dos.")
    hasta = clock.en_cdmx(pausa.hasta) if pausa.hasta else None
    if pausa.dias is not None:
        hasta = ahora + timedelta(days=pausa.dias)
    if hasta is not None and (hasta <= ahora or hasta > ahora + timedelta(days=cargar_config().r3_pausa_maxima_dias)):
        raise HTTPException(422, "La pausa debe terminar en el futuro y durar como máximo 14 días.")
    ctx.persona.pausa_hasta = hasta
    db.add(ctx.persona)
    db.commit()
    return {"pausa_hasta": iso(hasta)}


# --- Consentimientos -----------------------------------------------------------------------------------


def _estado_consentimiento(ctx, tipo: TipoConsentimiento) -> dict[str, Any]:
    fila = ultimo_por_tipo(ctx.consentimientos, tipo)
    return {
        "tipo": tipo.value,
        "vigente": ctx.vigente(tipo, clock.ahora()),
        "otorgado_en": iso(fila.otorgado_en) if fila else None,
        "vence_en": iso(fila.vence_en) if fila else None,
        "revocado_en": iso(fila.revocado_en) if fila else None,
    }


@router.get("/{persona_id}/consentimientos")
def consentimientos(persona_id: str, actor: ActorActual, db: BD) -> list[dict[str, Any]]:
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.VER_RESUMEN_PERSONA, recurso(ctx))
    return [_estado_consentimiento(ctx, t) for t in TipoConsentimiento]


class CambioConsentimiento(BaseModel):
    vigente: bool
    confirmo_consecuencia: bool = False  # segunda confirmación para retirar aviso_en_crisis (docs/01 §7)


@router.put("/{persona_id}/consentimientos/{tipo}")
def cambiar_consentimiento(
    persona_id: str, tipo: TipoConsentimiento, cambio: CambioConsentimiento, actor: ActorActual, db: BD
) -> dict[str, Any]:
    """Solo la persona (caso 3 de docs/03). Cada cambio es una fila nueva del historial."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.MODIFICAR_CONSENTIMIENTO, recurso(ctx), "Solo la persona puede cambiar sus permisos.")
    ahora = clock.ahora()
    if cambio.vigente == ctx.vigente(tipo, ahora):
        if not cambio.vigente and ultimo_por_tipo(ctx.consentimientos, tipo) is None:
            db.add(declinar(ctx.consentimientos, persona_id, tipo))  # un "no" de la configuración inicial
            db.commit()
        return _estado_consentimiento(ctx, tipo)
    if cambio.vigente:
        vigencia = leer_json_semilla("config_reglas.json")["consentimientos"]["vigencia_dias"]
        db.add(otorgar(ctx.consentimientos, persona_id, tipo, ahora, vigencia))
    elif tipo == TipoConsentimiento.COMPARTIR_FAMILIAR:
        revocacion = revocar_compartir(ctx, actor.id, ahora)  # cierra R1/R2/R3/R5, no R4
        db.add(revocacion.consentimiento)
        for evento in revocacion.eventos:
            db.add(evento)
        for alerta in ctx.alertas:
            db.add(alerta)
    else:
        if tipo == TipoConsentimiento.AVISO_EN_CRISIS and not cambio.confirmo_consecuencia:
            raise HTTPException(
                409,
                {
                    "requiere": "confirmo_consecuencia",
                    "mensaje": "Retirar el aviso en crisis requiere una segunda confirmación.",
                },
            )
        db.add(revocar(ctx.consentimientos, persona_id, tipo, ahora))
        if tipo == TipoConsentimiento.DOMICILIO_EMERGENCIA:
            ctx.persona.domicilio_emergencia = None  # sin consentimiento, el dato no se conserva
            db.add(ctx.persona)
    db.commit()
    return _estado_consentimiento(ctx, tipo)


# --- Configuración inicial (D13): contacto para momentos difíciles y domicilio de emergencia ---------------


def _contacto_dificil(db, persona: Persona) -> dict[str, Any] | None:
    if persona.contacto_dificil_tipo is None:
        return None
    familiar = db.get(Familiar, persona.contacto_dificil_id) if persona.contacto_dificil_tipo == TipoResponsable.FAMILIAR else None
    return {
        "tipo": persona.contacto_dificil_tipo.value,
        "id": persona.contacto_dificil_id,
        "nombre_pila": familiar.nombre_pila if familiar else None,
    }


class ContactoDificil(BaseModel):
    tipo: TipoResponsable | None  # null = sin contacto para momentos difíciles
    familiar_id: str | None = None


@router.put("/{persona_id}/contacto-dificil")
def elegir_contacto_dificil(persona_id: str, cuerpo: ContactoDificil, actor: ActorActual, db: BD) -> dict[str, Any] | None:
    """Quién recibe primero una R4 alta (docs/01 §4): un familiar autorizado o Coordinación (con su aviso vigente)."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.MODIFICAR_CONSENTIMIENTO, recurso(ctx), "Solo la persona elige su contacto para momentos difíciles.")
    persona = ctx.persona
    if cuerpo.tipo is None:
        persona.contacto_dificil_tipo, persona.contacto_dificil_id = None, None
    elif cuerpo.tipo == TipoResponsable.FAMILIAR:
        vinculo = ctx.vinculo_de(cuerpo.familiar_id) if cuerpo.familiar_id else None
        if vinculo is None or vinculo.estado != EstadoVinculo.AUTORIZADO:
            raise HTTPException(422, "Solo puede elegir a un familiar autorizado.")
        persona.contacto_dificil_tipo, persona.contacto_dificil_id = TipoResponsable.FAMILIAR, cuerpo.familiar_id
    else:
        if not ctx.vigente(TipoConsentimiento.ESCALAMIENTO_COORDINACION, clock.ahora()) or ctx.coordinador_id is None:
            raise HTTPException(409, "Para elegir a Coordinación, primero active el aviso a Coordinación.")
        persona.contacto_dificil_tipo, persona.contacto_dificil_id = TipoResponsable.COORDINACION, ctx.coordinador_id
    db.add(persona)
    db.commit()
    return _contacto_dificil(db, persona)


class DomicilioEmergencia(BaseModel):
    domicilio: str = Field(min_length=1, max_length=200)

    @field_validator("domicilio")
    @classmethod
    def sin_espacios_sueltos(cls, valor: str) -> str:
        if not valor.strip():
            raise ValueError("El domicilio está vacío.")
        return valor.strip()


@router.put("/{persona_id}/domicilio-emergencia")
def registrar_domicilio(persona_id: str, cuerpo: DomicilioEmergencia, actor: ActorActual, db: BD) -> dict[str, str]:
    """Solo con el consentimiento `domicilio_emergencia` vigente; solo lo ve Coordinación en R4 inminente."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.MODIFICAR_CONSENTIMIENTO, recurso(ctx), "Solo la persona registra su domicilio de emergencia.")
    if not ctx.vigente(TipoConsentimiento.DOMICILIO_EMERGENCIA, clock.ahora()):
        raise HTTPException(409, "Primero active el permiso de domicilio de emergencia.")
    ctx.persona.domicilio_emergencia = cuerpo.domicilio
    db.add(ctx.persona)
    db.commit()
    return {"domicilio_emergencia": cuerpo.domicilio}


# --- Vínculos y solicitudes --------------------------------------------------------------------------------


@router.get("/{persona_id}/vinculos")
def vinculos(persona_id: str, actor: ActorActual, db: BD) -> list[dict[str, Any]]:
    """Familiares en orden de jerarquía y solicitudes: la persona (Mi familia) y el familiar principal (Contactos, P08).
    Sin correos. P22 (docs/03 caso 25): la persona ve el teléfono de sus familiares autorizados, para llamarles; el
    familiar principal no ve teléfonos."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.VER_CONTACTOS, recurso(ctx), "Solo la persona y su familiar principal ven los contactos.")
    es_la_persona = actor.id == persona_id
    salida = []
    for v in sorted(ctx.vinculos, key=lambda v: (v.orden is None, v.orden or 0, v.familiar_id)):
        familiar = db.get(Familiar, v.familiar_id)
        fila = {
            "familiar_id": v.familiar_id,
            "nombre_pila": contactos.nombre_para_la_persona(familiar, v),
            "parentesco": v.parentesco,
            "estado": v.estado.value,
            "orden": v.orden,
            "alta_por": v.alta_por.value,
        }
        if es_la_persona:
            fila["telefono"] = familiar.telefono if v.estado == EstadoVinculo.AUTORIZADO else None
        salida.append(fila)
    return salida


class PedidoLlamada(BaseModel):
    familiar_id: str = Field(min_length=1, max_length=60)


@router.post("/{persona_id}/pedir-llamada", status_code=201)
def pedir_llamada(persona_id: str, cuerpo: PedidoLlamada, actor: ActorActual, db: BD) -> dict[str, Any]:
    """«Pedir a {nombre} que me llame» en Mi familia (P22, #55, docs/03 caso 25): la misma R1 nivel 1 que pedirlo en
    la plática (regla 5c: lo pide ella). Solo a un familiar autorizado y con el permiso de compartir vigente."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.PEDIR_LLAMADA, recurso(ctx), "Solo la persona puede pedir que le llamen.")
    vinculo = ctx.vinculo_de(cuerpo.familiar_id)
    if vinculo is None or vinculo.estado != EstadoVinculo.AUTORIZADO:
        raise HTTPException(409, {"motivo": "no_autorizado"})
    ahora, config = clock.ahora(), cargar_config()
    if not ctx.compartir_vigente(ahora):
        raise HTTPException(409, {"motivo": "sin_consentimiento"})
    alerta_id = None
    for disparo in evaluar_reglas(ctx, ahora, config, solicitud_aviso=True, familiar_nombrado=cuerpo.familiar_id):
        aplicado = aplicar_disparo(ctx, disparo, ahora, config)
        if aplicado is not None:
            repo.guardar_disparo(db, aplicado)
            alerta_id = aplicado.alerta.id
    db.commit()
    return {
        "alerta_id": alerta_id,
        "familiar": repo.nombre_de(db, cuerpo.familiar_id, TipoResponsable.FAMILIAR),
        "avisado": alerta_id is not None,
    }


class DecisionVinculo(BaseModel):
    decision: Decision


@router.put("/{persona_id}/vinculos/{familiar_id}")
def decidir_vinculo(persona_id: str, familiar_id: str, cuerpo: DecisionVinculo, actor: ActorActual, db: BD) -> dict[str, Any]:
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.RESPONDER_SOLICITUD, recurso(ctx), "Solo la persona decide quién ve su información.")
    vinculo = ctx.vinculo_de(familiar_id)
    if vinculo is None:
        raise HTTPException(404, "Esa persona no tiene vínculo con ese familiar.")
    try:
        decidir(vinculo, cuerpo.decision, ctx.vinculos, clock.ahora())
    except CambioInvalido as error:
        raise HTTPException(409, str(error)) from None
    db.add(vinculo)
    db.commit()
    return {"familiar_id": familiar_id, "estado": vinculo.estado.value, "orden": vinculo.orden}


class Solicitud(BaseModel):
    parentesco: str = Field(min_length=1, max_length=30)


@router.post("/{persona_id}/solicitudes", status_code=201)
def solicitar_acceso(persona_id: str, cuerpo: Solicitud, actor: ActorActual, db: BD) -> dict[str, Any]:
    """Un familiar pide ver el resumen; queda registrado y la persona lo ve en Ajustes (caso 1 de docs/03)."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.SOLICITAR_ACCESO, recurso(ctx), "Ya tiene un vínculo con esta persona.")
    ahora = clock.ahora()
    vinculo = ctx.vinculo_de(actor.id) or Vinculo(
        persona_id=persona_id, familiar_id=actor.id, parentesco=cuerpo.parentesco, fecha_estado=ahora,
        estado=EstadoVinculo.SOLICITUD_PENDIENTE,
    )
    vinculo.estado, vinculo.orden, vinculo.fecha_estado = EstadoVinculo.SOLICITUD_PENDIENTE, None, ahora
    db.add(vinculo)
    db.add(EventoTecnico(persona_id=persona_id, fecha=ahora, tipo=TipoEventoTecnico.SOLICITUD_ACCESO,
                         motivo=f"{actor.id} pidió acceso"))
    db.commit()
    return {"persona_id": persona_id, "estado": vinculo.estado.value}


# --- Contactos nuevos (D10) ------------------------------------------------------------------------------


class ContactoNuevo(BaseModel):
    nombre_pila: str = Field(min_length=1, max_length=40)
    parentesco: str = Field(min_length=1, max_length=30)
    telefono: str
    correo: str
    apodos: list[str] = Field(default_factory=list, max_length=5)
    alerta_r5_id: int | None = None

    @field_validator("telefono")
    @classmethod
    def telefono_ficticio(cls, valor: str) -> str:
        """P20 (#42), P22 (#57): 10 dígitos, con o sin +52 y espacios; se guarda como «5512345678»."""
        try:
            return normalizar_telefono(valor)
        except ValueError:
            raise ValueError("Escriba los 10 dígitos del teléfono, sin espacios.") from None

    @field_validator("correo")
    @classmethod
    def correo_valido(cls, valor: str) -> str:
        """P23 (CLAUDE.md regla 10): cualquier correo, para probar con los del equipo; se guarda en minúsculas."""
        try:
            return normalizar_correo(valor)
        except ValueError:
            raise ValueError("Escriba un correo como nombre@correo.com.") from None


@router.post("/{persona_id}/contactos", status_code=201)
def dar_de_alta_contacto(persona_id: str, datos: ContactoNuevo, actor: ActorActual, db: BD) -> dict[str, Any]:
    """El familiar principal agrega un contacto (o la persona, si no tiene ningún familiar). Entra sin acceso."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.ALTA_FAMILIAR, recurso(ctx), "Solo el familiar principal puede agregar contactos.")
    alerta_r5 = None
    if datos.alerta_r5_id is not None:
        alerta_r5 = db.get(Alerta, datos.alerta_r5_id)
        if not contactos.r5_valida(alerta_r5, persona_id):
            raise HTTPException(409, "Esa solicitud de contacto no existe o es de otra persona.")
        exigir(actor, Accion.ATENDER_ALERTA, recurso(ctx, alerta_r5), "Esa solicitud ya no se puede atender.")
    real = get_settings().modo == "real"
    try:
        familiar, codigo = contactos.dar_de_alta(db, ctx, actor.id, datos.model_dump(), clock.ahora(), alerta_r5, con_codigo=real)
    except contactos.YaEnSuLista:
        raise HTTPException(409, {"motivo": "ya_en_su_lista", "mensaje": "Ese teléfono ya está en su lista."}) from None
    respuesta = {"familiar_id": familiar.id, "estado": EstadoVinculo.INVITADO.value}
    if codigo is not None:
        # P21: el código de invitación se muestra una sola vez, a quien agregó al familiar, para compartirlo.
        horas = leer_json_semilla("config_reglas.json")["contactos"]["token_activacion_horas"]
        # P23: también le llega por correo (si el correo está configurado); el texto no lleva nombres.
        # P24 (#73): al correo que se escribió, exista o no el contacto (el suyo no se revela a quien lo agrega).
        por_correo = correo.mandar(datos.correo, "correo_invitacion", codigo=codigo, horas=horas)
        respuesta |= {"codigo": codigo, "vence_en_horas": horas, "por_correo": por_correo}
    return respuesta


class TelefonoNuevo(BaseModel):
    telefono: str

    @field_validator("telefono")
    @classmethod
    def diez_digitos(cls, valor: str) -> str:
        try:
            return normalizar_telefono(valor)
        except ValueError:
            raise ValueError("Escriba los 10 dígitos del teléfono, sin espacios.") from None


@router.put("/{persona_id}/contactos/{familiar_id}/telefono")
def cambiar_telefono_de_contacto(persona_id: str, familiar_id: str, cuerpo: TelefonoNuevo, actor: ActorActual, db: BD) -> dict[str, Any]:
    """P24 (#74): el familiar principal corrige el teléfono de un contacto de su lista solo mientras ese contacto no
    tenga cuenta; si la tiene, lo cambia él mismo desde Cuenta. Queda registrado, sin los números."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.ALTA_FAMILIAR, recurso(ctx), "Solo el familiar principal cambia el teléfono de un contacto.")
    familiar = db.get(Familiar, familiar_id)
    if familiar is None or ctx.vinculo_de(familiar_id) is None:
        raise HTTPException(404, "Ese contacto no está en la lista.")
    if contactos.tiene_cuenta(db, familiar_id) is not None:
        raise HTTPException(409, {"motivo": "tiene_cuenta", "mensaje": "Ese contacto ya tiene cuenta: él cambia su teléfono."})
    try:
        contactos.cambiar_telefono(db, familiar, cuerpo.telefono, "su familiar principal", clock.ahora())
    except contactos.TelefonoEnUso:
        raise HTTPException(409, {"motivo": "telefono_en_uso", "mensaje": "Ese teléfono ya es de otro contacto."}) from None
    return {"familiar_id": familiar_id, "cambiado": True}


NOMBRE_SOLICITADO = re.compile(r"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' .-]{1,40}$")


class SolicitudContacto(BaseModel):
    nombre: str

    @field_validator("nombre")
    @classmethod
    def solo_un_nombre(cls, valor: str) -> str:
        """Solo un nombre o apodo (es lo único que se guarda, en el motivo de la R5); nada de texto libre."""
        valor = " ".join(valor.split())
        if not NOMBRE_SOLICITADO.match(valor):
            raise ValueError("Escriba solo el nombre o el apodo.")
        return valor


@router.post("/{persona_id}/solicitudes-contacto", status_code=201)
def pedir_contacto(persona_id: str, cuerpo: SolicitudContacto, actor: ActorActual, db: BD) -> dict[str, Any]:
    """"Pedir a {principal} que agregue a alguien" desde la app (P07): la misma R5 que por voz, a petición suya.
    Sin familiares autorizados el alta es directa (caso C); con alguien que ya está en su lista no se crea nada."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.PEDIR_CONTACTO, recurso(ctx), "Solo la persona puede pedir que agreguen a alguien.")
    ahora = clock.ahora()
    if not ctx.compartir_vigente(ahora):
        raise HTTPException(409, "Sin el permiso de compartir con su familia no se puede pedir.")
    familiares = repo.familiares_conocidos(db, ctx, ahora)
    if not familiares:
        raise HTTPException(409, "No tiene familiares autorizados: puede agregar a alguien directamente.")
    if resolver_mencion(cuerpo.nombre, familiares).caso in (CasoMencion.A, CasoMencion.D):
        raise HTTPException(409, "Esa persona ya está en su lista.")
    aplicado = aplicar_disparo(ctx, Disparo(Regla.R5, None, nombre_solicitado=cuerpo.nombre), ahora, cargar_config())
    if aplicado is None:
        raise HTTPException(409, "No hay a quién pedírselo.")
    repo.guardar_disparo(db, aplicado)
    db.commit()
    return {"alerta_id": aplicado.alerta.id, "principal": familiares[0].nombre_pila}


@router.delete("/{persona_id}/historial")
def borrar_historial(persona_id: str, actor: ActorActual, db: BD) -> dict[str, int]:
    """"Borrar mi historial" (P07, decisión del equipo): borra las señales de sus pláticas. Se conservan las
    alertas y lo que hizo cada persona, el historial de permisos, las tomas y la ficha. Queda un evento técnico
    con la fecha, para que R3 cuente desde el borrado."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.BORRAR_HISTORIAL, recurso(ctx), "Solo la persona puede borrar su historial.")
    sesiones = db.exec(select(Sesion).where(Sesion.persona_id == persona_id)).all()
    for sesion in sesiones:
        db.delete(sesion)
    db.add(
        EventoTecnico(
            persona_id=persona_id,
            fecha=clock.ahora(),
            tipo=TipoEventoTecnico.HISTORIAL_BORRADO,
            motivo="La persona borró las señales de sus pláticas",
        )
    )
    db.commit()
    return {"sesiones_borradas": len(sesiones)}


# --- Medicamentos ----------------------------------------------------------------------------------------


VISIBLES = (EstadoMedicamento.ACTIVO, EstadoMedicamento.PROPUESTO)
SIN_DOSIS = {
    "vacio": "Escriba el nombre del medicamento.",
    "largo": "El nombre es demasiado largo.",
    "dosis": "Escriba solo el nombre, sin la dosis.",
}


class NuevoMedicamento(BaseModel):
    nombre: str = Field(min_length=1, max_length=120)
    hora: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")  # «08:00»


class CambioHora(BaseModel):
    hora: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")


def _hora(texto: str):
    return datetime.strptime(texto, "%H:%M").time()


def _vista_medicamento(db, m: Medicamento) -> dict[str, Any]:
    propuso = repo.nombre_de(db, m.propuesto_por, TipoResponsable.FAMILIAR) if m.propuesto_por else None
    return {
        "id": m.id,
        "nombre": m.nombre,
        "hora": m.hora.strftime("%H:%M"),
        "activo": m.activo,
        "estado": m.estado.value,
        "propuesto_por": propuso,
    }


def _medicamento_de(db, persona_id: str, medicamento_id: int) -> Medicamento:
    m = db.get(Medicamento, medicamento_id)
    if m is None or m.persona_id != persona_id or m.estado not in VISIBLES:
        raise HTTPException(404, "No existe ese medicamento.")
    return m


@router.get("/{persona_id}/medicamentos")
def medicamentos(persona_id: str, actor: ActorActual, db: BD) -> dict[str, Any]:
    """Sin dosis. Los activos y los propuestos (P19). El familiar principal los ve solo con el permiso `medicamentos`."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.VER_MEDICAMENTOS, recurso(ctx), "No tiene permiso para ver los medicamentos.")
    meds = db.exec(select(Medicamento).where(Medicamento.persona_id == persona_id)).all()
    ids = [m.id for m in meds]
    tomas = db.exec(select(TomaMedicamento).where(TomaMedicamento.medicamento_id.in_(ids))).all() if ids else []
    visibles = sorted((m for m in meds if m.estado in VISIBLES), key=lambda m: m.hora)
    return {
        "medicamentos": [_vista_medicamento(db, m) for m in visibles],
        "hoy": tomas_de_hoy(meds, tomas, clock.ahora()),
    }


@router.post("/{persona_id}/medicamentos", status_code=201)
def agregar_medicamento(persona_id: str, cuerpo: NuevoMedicamento, actor: ActorActual, db: BD) -> dict[str, Any]:
    """P19: la persona lo agrega y queda activo; el familiar principal con el permiso `medicamentos` lo propone y
    queda `propuesto` hasta que ella lo confirme (regla 5c). Sin dosis: solo nombre y hora."""
    ctx = contexto(db, persona_id)
    r = recurso(ctx)
    es_la_persona = actor.id == persona_id
    if es_la_persona:
        exigir(actor, Accion.GESTIONAR_MEDICAMENTOS, r)
    else:
        exigir(actor, Accion.PROPONER_MEDICAMENTO, r, "Solo el familiar principal, con el permiso de recordatorios, puede proponer un medicamento.")
    try:
        nombre = validar_nombre(cuerpo.nombre)
    except ValueError as e:
        raise HTTPException(422, {"motivo": str(e), "campos": ["nombre"], "mensaje": SIN_DOSIS[str(e)]}) from None
    m = Medicamento(persona_id=persona_id, nombre=nombre, hora=_hora(cuerpo.hora))
    fijar_estado(m, EstadoMedicamento.ACTIVO if es_la_persona else EstadoMedicamento.PROPUESTO, clock.ahora())
    m.propuesto_por = None if es_la_persona else actor.id
    db.add(m)
    db.commit()
    db.refresh(m)
    return _vista_medicamento(db, m)


@router.put("/{persona_id}/medicamentos/{medicamento_id}")
def cambiar_hora(persona_id: str, medicamento_id: int, cuerpo: CambioHora, actor: ActorActual, db: BD) -> dict[str, Any]:
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.GESTIONAR_MEDICAMENTOS, recurso(ctx), "Solo la persona cambia sus recordatorios.")
    m = _medicamento_de(db, persona_id, medicamento_id)
    m.hora = _hora(cuerpo.hora)
    m.fecha_estado = clock.ahora()
    db.add(m)
    db.commit()
    return _vista_medicamento(db, m)


@router.delete("/{persona_id}/medicamentos/{medicamento_id}")
def quitar_medicamento(persona_id: str, medicamento_id: int, actor: ActorActual, db: BD) -> dict[str, Any]:
    """Queda `retirado`: deja de avisar, pero sus tomas pasadas se conservan."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.GESTIONAR_MEDICAMENTOS, recurso(ctx), "Solo la persona quita sus recordatorios.")
    m = _medicamento_de(db, persona_id, medicamento_id)
    try:
        cambiar_estado(m, EstadoMedicamento.RETIRADO, clock.ahora())
    except CambioDeMedicamentoInvalido:
        raise HTTPException(409, "Ese medicamento todavía es una propuesta: confírmela o recházela.") from None
    db.add(m)
    db.commit()
    return _vista_medicamento(db, m)


@router.post("/{persona_id}/medicamentos/{medicamento_id}/confirmar")
def confirmar_medicamento(persona_id: str, medicamento_id: int, actor: ActorActual, db: BD) -> dict[str, Any]:
    """La persona confirma lo que propuso su familiar principal (regla 5c): desde ahí le avisa."""
    return _decidir_medicamento(persona_id, medicamento_id, "confirmar", actor, db)


@router.post("/{persona_id}/medicamentos/{medicamento_id}/rechazar")
def rechazar_medicamento(persona_id: str, medicamento_id: int, actor: ActorActual, db: BD) -> dict[str, Any]:
    """La persona rechaza lo que propuso su familiar principal: no le avisa."""
    return _decidir_medicamento(persona_id, medicamento_id, "rechazar", actor, db)


def _decidir_medicamento(persona_id: str, medicamento_id: int, decision: str, actor, db) -> dict[str, Any]:
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.GESTIONAR_MEDICAMENTOS, recurso(ctx), "Solo la persona confirma sus recordatorios.")
    m = _medicamento_de(db, persona_id, medicamento_id)
    destino = EstadoMedicamento.ACTIVO if decision == "confirmar" else EstadoMedicamento.RECHAZADO
    try:
        cambiar_estado(m, destino, clock.ahora())
    except CambioDeMedicamentoInvalido:
        raise HTTPException(409, "Ese medicamento ya estaba decidido.") from None
    db.add(m)
    db.commit()
    return _vista_medicamento(db, m)


@router.post("/{persona_id}/medicamentos/{medicamento_id}/tomas", status_code=201)
def confirmar_toma(persona_id: str, medicamento_id: int, actor: ActorActual, db: BD) -> dict[str, Any]:
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.GESTIONAR_MEDICAMENTOS, recurso(ctx), "Solo la persona confirma sus tomas.")
    medicamento = db.get(Medicamento, medicamento_id)
    if medicamento is None or medicamento.persona_id != persona_id:
        raise HTTPException(404, "No existe ese medicamento.")
    toma = TomaMedicamento(medicamento_id=medicamento_id, fecha=clock.ahora(), confirmada=True)
    db.add(toma)
    db.commit()
    return {"medicamento_id": medicamento_id, "fecha": iso(toma.fecha)}


# --- Apoyo humano, "Mis señales" y ficha de conversación ----------------------------------------------------


@router.post("/{persona_id}/apoyo-humano")
def solicitar_apoyo_humano(persona_id: str, actor: ActorActual, db: BD) -> dict[str, Any]:
    """Botón "Solicitar apoyo humano" (pantalla C): la alerta abierta pasa a Coordinación de inmediato."""
    revisar_y_guardar(db)
    ctx = contexto(db, persona_id)
    ahora = clock.ahora()
    alerta = servicio_alertas.solicitar_apoyo(db, ctx, actor, ahora)
    ctx = contexto(db, persona_id)
    alerta = next(a for a in ctx.alertas if a.id == alerta.id)
    return servicio_alertas.vista(db, ctx, alerta, actor, ahora)


@router.get("/{persona_id}/senales")
def mis_senales(persona_id: str, actor: ActorActual, db: BD) -> list[dict[str, Any]]:
    """Ajustes → "Mis señales": cada plática con su señal y confianza, y si la persona dijo "No era así"."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.VER_HISTORIAL_SENALES, recurso(ctx), "Solo la persona ve su historial de señales.")
    return [
        {
            "sesion_id": s.id,
            "fecha": iso(s.inicio),
            "senal": s.etiqueta.value,
            "confianza": s.confianza.value,
            "mostrar_como": "inconcluso" if s.confianza.value == "baja" else "senal",
            "corregida_por_persona": s.corregida_por_persona,
        }
        for s in sorted(ctx.sesiones, key=lambda s: s.inicio, reverse=True)
    ]


@router.put("/{persona_id}/senales/{sesion_id}/no-era-asi")
def no_era_asi(persona_id: str, sesion_id: int, actor: ActorActual, db: BD) -> dict[str, Any]:
    """La persona corrige una señal: deja de contar en la tendencia, la línea base y R2."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.MARCAR_NO_ERA_ASI, recurso(ctx), "Solo la persona corrige sus señales.")
    sesion = next((s for s in ctx.sesiones if s.id == sesion_id), None)
    if sesion is None:
        raise HTTPException(404, "No existe esa plática.")
    sesion.corregida_por_persona = True
    db.add(sesion)
    db.commit()
    return {"sesion_id": sesion_id, "corregida_por_persona": True}


def _rasgo(db, persona_id: str, rasgo_id: int):
    rasgo = db.get(RasgoFicha, rasgo_id)
    if rasgo is None or rasgo.persona_id != persona_id:
        raise HTTPException(404, "No existe ese rasgo.")
    return rasgo


def _vista_rasgo(rasgo) -> dict[str, Any]:
    return {
        "id": rasgo.id,
        "campo": rasgo.campo.value,
        "valor": rasgo.valor,
        "origen": rasgo.origen.value,
        "estado": rasgo.estado.value,
        "editado_por": rasgo.editado_por,
        "confirmado_en": iso(rasgo.confirmado_en),
    }


@router.get("/{persona_id}/ficha")
def ficha(persona_id: str, actor: ActorActual, db: BD) -> list[dict[str, Any]]:
    """Ficha de conversación (D11): la ven la persona y el familiar principal. Cochi solo usa los confirmados.
    En P05 no se generan propuestas nuevas con IA (hallazgo 4 de la auditoría, pendiente)."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.VER_FICHA, recurso(ctx), "No tiene permiso para ver la ficha de conversación.")
    rasgos = db.exec(select(RasgoFicha).where(RasgoFicha.persona_id == persona_id)).all()
    return [_vista_rasgo(r) for r in rasgos]


# Agregar a la ficha (docs/09 §3): lo que la persona escribe de sí misma queda confirmado (configuración inicial y,
# desde P20, «Agregar algo»); lo que propone su familiar principal espera su confirmación (#44, docs/03 casos 17 y 18).
CAMPOS_DE_UN_VALOR = {CampoFicha.NOMBRE_PREFERIDO, CampoFicha.TRATO}
TRATOS = {"usted", "tú"}


class NuevoRasgo(BaseModel):
    campo: CampoFicha
    valor: str = Field(min_length=1, max_length=200)


def _quitar_anteriores(db, persona_id: str, campo: CampoFicha, *, solo_confirmados: bool, excepto: int | None = None) -> None:
    """Nombre y trato tienen un solo valor: el nuevo reemplaza al anterior. Los demás campos se acumulan."""
    if campo not in CAMPOS_DE_UN_VALOR:
        return
    consulta = select(RasgoFicha).where(RasgoFicha.persona_id == persona_id, RasgoFicha.campo == campo)
    if solo_confirmados:
        consulta = consulta.where(RasgoFicha.estado == EstadoRasgo.CONFIRMADO)
    for anterior in db.exec(consulta).all():
        if anterior.id != excepto:
            db.delete(anterior)


@router.post("/{persona_id}/ficha", status_code=201)
def agregar_rasgo(persona_id: str, cuerpo: NuevoRasgo, actor: ActorActual, db: BD) -> dict[str, Any]:
    """La persona agrega un rasgo → `confirmado` con origen `formulario`, y reemplaza a cualquier otro de nombre o
    trato. El familiar principal lo propone → `propuesto` con origen `familiar`: Cochi no lo usa ni reemplaza nada
    hasta que la persona lo confirma (regla 5c). Los demás roles → 403."""
    ctx = contexto(db, persona_id)
    de_la_persona = puede(actor, Accion.CONFIRMAR_RASGO, recurso(ctx))
    if not de_la_persona:
        exigir(actor, Accion.EDITAR_FICHA, recurso(ctx), "Solo la persona o su familiar principal agregan algo a la ficha.")
    valor = " ".join(cuerpo.valor.split())
    if not valor:
        raise HTTPException(422, "Escriba qué quiere agregar.")
    if cuerpo.campo == CampoFicha.TRATO and valor not in TRATOS:
        raise HTTPException(422, "El trato es «usted» o «tú».")
    if de_la_persona:
        _quitar_anteriores(db, persona_id, cuerpo.campo, solo_confirmados=False)
        rasgo = RasgoFicha(
            persona_id=persona_id, campo=cuerpo.campo, valor=valor, origen=OrigenRasgo.FORMULARIO,
            estado=EstadoRasgo.CONFIRMADO, confirmado_en=clock.ahora(),
        )
    else:
        rasgo = RasgoFicha(
            persona_id=persona_id, campo=cuerpo.campo, valor=valor, origen=OrigenRasgo.FAMILIAR,
            estado=EstadoRasgo.PROPUESTO, editado_por=actor.id,
        )
    db.add(rasgo)
    db.commit()
    db.refresh(rasgo)
    return _vista_rasgo(rasgo)


class EdicionRasgo(BaseModel):
    valor: str = Field(min_length=1, max_length=200)


@router.put("/{persona_id}/ficha/{rasgo_id}")
def editar_rasgo(persona_id: str, rasgo_id: int, cuerpo: EdicionRasgo, actor: ActorActual, db: BD) -> dict[str, Any]:
    """El familiar principal edita: queda `editado` y Cochi no lo usa hasta que la persona lo confirme (caso 10)."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.EDITAR_FICHA, recurso(ctx), "Solo el familiar principal edita la ficha.")
    rasgo = _rasgo(db, persona_id, rasgo_id)
    rasgo.valor, rasgo.estado, rasgo.editado_por, rasgo.confirmado_en = cuerpo.valor, EstadoRasgo.EDITADO, actor.id, None
    db.add(rasgo)
    db.commit()
    return _vista_rasgo(rasgo)


@router.post("/{persona_id}/ficha/{rasgo_id}/{decision}")
def decidir_rasgo(persona_id: str, rasgo_id: int, decision: str, actor: ActorActual, db: BD) -> dict[str, Any]:
    """La persona confirma o rechaza un rasgo; el familiar principal descarta uno propuesto (P08)."""
    if decision not in ("confirmar", "rechazar", "descartar"):
        raise HTTPException(404, "Decisión desconocida.")
    ctx = contexto(db, persona_id)
    rasgo = _rasgo(db, persona_id, rasgo_id) if decision == "descartar" else None
    if rasgo is not None:
        # P08 (docs/04 §3, 8c): el familiar principal descarta lo propuesto; lo confirmado es de la persona.
        exigir(actor, Accion.EDITAR_FICHA, recurso(ctx), "Solo el familiar principal descarta rasgos propuestos.")
        if rasgo.estado not in (EstadoRasgo.PROPUESTO, EstadoRasgo.EDITADO):
            raise HTTPException(409, "Lo que la persona confirmó solo ella lo puede borrar.")
        rasgo.estado, rasgo.editado_por, rasgo.confirmado_en = EstadoRasgo.RECHAZADO, actor.id, None
        db.add(rasgo)
        db.commit()
        return _vista_rasgo(rasgo)
    exigir(actor, Accion.CONFIRMAR_RASGO, recurso(ctx), "Solo la persona confirma los rasgos de su ficha.")
    rasgo = _rasgo(db, persona_id, rasgo_id)
    if decision == "confirmar":
        rasgo.estado, rasgo.confirmado_en = EstadoRasgo.CONFIRMADO, clock.ahora()
        _quitar_anteriores(db, persona_id, rasgo.campo, solo_confirmados=True, excepto=rasgo.id)  # P20: un solo nombre
    else:
        rasgo.estado, rasgo.confirmado_en = EstadoRasgo.RECHAZADO, None
    db.add(rasgo)
    db.commit()
    return _vista_rasgo(rasgo)


@router.delete("/{persona_id}/ficha/{rasgo_id}", status_code=204)
def borrar_rasgo(persona_id: str, rasgo_id: int, actor: ActorActual, db: BD) -> None:
    """La persona puede borrar cualquier rasgo (docs/09 §3)."""
    ctx = contexto(db, persona_id)
    exigir(actor, Accion.CONFIRMAR_RASGO, recurso(ctx), "Solo la persona borra rasgos de su ficha.")
    db.delete(_rasgo(db, persona_id, rasgo_id))
    db.commit()

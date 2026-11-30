"""Servicio de conversación: proceso de docs/01 §1, pasos 1 a 5 (docs/08 §2, 4 capas).

PRIVACIDAD (regla 1 de CLAUDE.md): el texto de cada turno solo vive dentro de `turno()`. En memoria
se guardan únicamente valores cerrados (etiqueta, confianza, subseñales, nivel de crisis, reglas que se
cumplieron, ids). Nada de texto se escribe en la BD, en logs ni en respuestas que no sean las del guion.
Excepción aprobada el 26/11 (P16): con la IA prendida, los últimos ⚙ 6 turnos de la plática en curso viven en
memoria seudonimizados, para que Cochi tenga contexto; se borran al terminar o al purgar la plática.

IA (P16, docs/08 §2): la intención (avisos, revocar, agregar) la sigue decidiendo el clasificador de palabras clave:
la IA conversa y aporta la señal, pero nunca dispara una acción. Si la IA falla, el guion y el clasificador de
palabras clave.
"""

import json
import time
import uuid
from collections import deque
from collections.abc import Callable
from concurrent.futures import Future, ThreadPoolExecutor
from concurrent.futures import TimeoutError as EsperaAgotada
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from sqlmodel import Session

from ..archivos_semilla import leer_json_semilla
from ..domain import clock
from ..domain.clasificacion import etiqueta_de_sesion
from ..domain.clasificador import Clasificador, ClasificadorPalabrasClave, ResultadoTurno, Tema
from ..domain.config_reglas import cargar_config
from ..domain.cuentas import CAMBIO_CON_CODIGO
from ..domain.contexto import ContextoPersona
from ..config import get_settings
from ..domain.familiares import CasoMencion, FamiliarConocido, nombre_para_agregar, nombre_suelto, resolver_mencion
from ..domain.intenciones import Intencion, es_confirmacion
from ..domain.lexico_crisis import NivelCrisis, evaluar_turno
from ..domain.reglas import Disparo, aplicar_disparo, evaluar_reglas
from ..domain.revocacion import revocar_compartir
from ..domain.seudonimos import Seudonimizado, contexto_familiares, ocultar_datos, reidentificar, seudonimizar
from ..domain.texto import fecha_para_decir
from ..domain.vinculos import Decision, decidir
from ..models import EventoTecnico, Sesion
from ..models.enums import (
    Confianza,
    EstadoVinculo,
    Etiqueta,
    Regla,
    ReglaAlerta,
    Subsenal,
    TipoEventoTecnico,
    TipoResponsable,
)
from . import crisis
from .. import repositorio as repo
from ..servicios import cuentas as servicio_cuentas
from .filtro_salida import es_segura
from .guion import GuionDemo
from .ia import MARCA_CRISIS, Clasificacion, MotorIA, prompt_clasificador, revisar_respuesta, sistema_cochi

# Intenciones que disparan una acción: con ellas no se le pide respuesta a la IA (contesta el guion).
_ACCIONES = frozenset({Intencion.REVOCAR, Intencion.AGREGAR_CONTACTO, Intencion.R1_SOLICITUD_AVISO})
_HILOS = ThreadPoolExecutor(max_workers=4, thread_name_prefix="cochi-ia")


# P19 (#37): los pasos de la pregunta gradual, en orden (docs/08 §4, regla 9).
PREGUNTAS_GRADUALES = ("crisis.pregunta_animo", "crisis.pregunta_cuenteme", "crisis.pregunta_ideas")

class SesionNoEncontrada(LookupError):
    pass


class SesionAjena(PermissionError):
    pass


@dataclass(frozen=True)
class Banner:
    """Aviso discreto a la persona fuera de crisis (docs/04 §4). El texto lo pone la app."""

    regla: str
    para: str  # "familiar" | "coordinacion"
    nombre: str | None


@dataclass(frozen=True)
class RespuestaInicio:
    sesion_id: str
    saludo: str
    consentimiento: bool
    esperando_confirmacion: bool = False
    frases_sugeridas: tuple[str, ...] = ()  # simulan la voz en la demo (guion)
    # P18: si en esta plática Cochi responde con IA o la IA da la señal; la app se lo muestra a la persona.
    ia_cochi: bool = False
    ia_clasificador: bool = False


@dataclass(frozen=True)
class RespuestaTurno:
    respuesta: str
    modo_crisis: bool
    nivel_crisis: str
    banner: Banner | None = None
    esperando_confirmacion: bool = False


@dataclass(frozen=True)
class RespuestaCierre:
    cierre: str
    guardada: bool
    modo_crisis: bool
    banner: Banner | None = None


@dataclass
class _Pendiente:
    tipo: str  # "revocacion" | "r1_ambiguo" | "r5" | "autorizar_contacto" | "agregar_nombre" | "contacto_dificil"
    opciones: tuple[str, ...] = ()
    nombre: str | None = None  # solo para R5; se guarda solo si la persona confirma


@dataclass
class _ContextoIA:
    """Solo con la IA prendida y mientras dura la plática (decisión del 26/11). Los nombres reales vienen de la BD
    y solo sirven para cambiarlos por fichas; el historial ya está seudonimizado."""

    nombres: list[str]
    familiares: list[FamiliarConocido]
    sistema: str
    diccionario: str
    historial: deque = field(default_factory=deque)

    def seudonimizar(self, texto: str) -> Seudonimizado:
        """Lo que puede salir a Claude: sin correos, teléfonos ni direcciones, y con fichas en lugar de nombres."""
        return seudonimizar(ocultar_datos(texto), self.nombres, self.familiares)


@dataclass
class EstadoSesion:
    """Lo único que se recuerda de una plática mientras dura. Sin texto."""

    id: str
    persona_id: str
    nombre: str
    inicio: datetime
    reloj_real: float  # tiempo transcurrido real (el reloj simulado no avanza mientras se platica)
    consentimiento: bool
    ultima_actividad: float = 0.0
    turnos: list[tuple[Etiqueta, Confianza]] = field(default_factory=list)
    subsenales: set[str] = field(default_factory=set)
    hubo_malestar_fisico: bool = False
    nivel_crisis: NivelCrisis = NivelCrisis.NINGUNO
    sensibilizada: bool = False
    menciones_linea_vida: int = 0
    avisado_en_crisis: bool = False
    contacto_crisis: str | None = None
    aportes: list[tuple[Regla, int]] = field(default_factory=list)
    indice_tema: int = 0
    pendiente: _Pendiente | None = None
    revoco: bool = False
    pasos_pregunta: int = 0  # P19 (#37): preguntas graduales hechas fuera de crisis (0 a 3)
    vueltas: dict[str, int] = field(default_factory=dict)  # qué variante del guion toca (números, nunca texto)
    ia: _ContextoIA | None = None
    sospecha_cochi: bool = False  # Cochi respondió [CRISIS] en este turno (#30)
    modelo_clasificador: str | None = None  # si la IA clasificó algún turno (para la versión de la sesión)
    # P18: los interruptores que había al empezar; un cambio desde Administración aplica desde la siguiente plática.
    cochi_ia: bool = False
    clasificador_ia: bool = False
    respondio_ia: bool = False  # en el turno en curso contestó Claude (para las cifras)


class ServicioConversacion:
    def __init__(
        self,
        clasificador: Clasificador | None = None,
        guion: GuionDemo | None = None,
        tiempo: Callable[[], float] = time.monotonic,
        ia: MotorIA | None = None,
    ):
        self._clasificador = clasificador or ClasificadorPalabrasClave()
        self._guion = guion or GuionDemo()
        self.ia = ia or MotorIA()
        self._tiempo = tiempo  # tiempo real transcurrido (no es la hora del día)
        self._sesiones: dict[str, EstadoSesion] = {}
        minutos = leer_json_semilla("config_reglas.json")["conversacion"]["inactividad_max_min"]
        self._inactividad_max = minutos * 60

    def _purgar_inactivas(self) -> None:
        """Auditoría de privacidad (hallazgo 3): una plática abandonada no se queda en memoria.
        Se descarta sin guardar nada (las alertas ya creadas en sus turnos siguen su curso)."""
        limite = self._tiempo() - self._inactividad_max
        for sesion_id in [i for i, e in self._sesiones.items() if e.ultima_actividad < limite]:
            del self._sesiones[sesion_id]

    # --- Ciclo de la sesión -----------------------------------------------------------------------

    def iniciar(self, db: Session, persona_id: str) -> RespuestaInicio:
        self._purgar_inactivas()
        ahora = clock.ahora()
        ctx = repo.cargar_contexto(db, persona_id)
        consentimiento = ctx.compartir_vigente(ahora)
        if not consentimiento:
            # Decisión A (docs/01 §1): evento técnico mínimo al iniciar, aunque la plática no se cierre.
            db.add(
                EventoTecnico(
                    persona_id=persona_id,
                    fecha=ahora,
                    tipo=TipoEventoTecnico.SESION_SIN_CONSENTIMIENTO,
                    motivo="Sin consentimiento compartir_familiar vigente",
                )
            )
            db.commit()
        estado = EstadoSesion(
            id=uuid.uuid4().hex,
            persona_id=persona_id,
            nombre=repo.nombre_para_cochi(db, ctx.persona),
            inicio=ahora,
            reloj_real=self._tiempo(),
            consentimiento=consentimiento,
            ultima_actividad=self._tiempo(),
        )
        self._sesiones[estado.id] = estado
        if consentimiento:  # sin consentimiento solo se platica con el guion (regla 2)
            omision = {"cochi_ia": self.ia.cochi_activa, "clasificador_ia": self.ia.clasificador_activo}
            vigentes = repo.interruptores(db, omision)
            estado.cochi_ia, estado.clasificador_ia = vigentes["cochi_ia"], vigentes["clasificador_ia"]
        if estado.cochi_ia or estado.clasificador_ia:
            estado.ia = self._contexto_ia(db, ctx, estado, ahora)
        saludo = self._guion.saludo(estado.nombre, ahora)
        # P21 (docs/03 caso 22): si su principal le cambió el PIN, se lo dice una sola vez.
        if (cuenta := servicio_cuentas.pin_por_avisar(db, persona_id)) is not None:
            fecha = fecha_para_decir(cuenta.pin_cambiado_en)
            if cuenta.pin_cambiado_por == CAMBIO_CON_CODIGO:  # P23: «Olvidé mi PIN», con el código del correo
                saludo += " " + self._guion.texto("R5.pin_cambiado_con_codigo", fecha=fecha)
            else:
                quien = repo.nombre_de(db, cuenta.pin_cambiado_por, TipoResponsable.FAMILIAR)
                saludo += " " + self._guion.texto("R5.pin_cambiado", familiar=quien, fecha=fecha)
            cuenta.pin_cambio_avisado = True
            db.add(cuenta)
            db.commit()
        # D10: un contacto nuevo que ya activó su cuenta espera que la persona lo autorice por voz. P21: el cuidador
        # que la registró va primero, con su propia frase.
        por_autorizar = sorted(
            (v for v in ctx.vinculos if v.estado == EstadoVinculo.ACEPTADO),
            key=lambda v: v.familiar_id != ctx.registrada_por,
        )
        if por_autorizar:
            vinculo = por_autorizar[0]
            nombre = repo.nombre_de(db, vinculo.familiar_id, TipoResponsable.FAMILIAR)
            estado.pendiente = _Pendiente("autorizar_contacto", opciones=(vinculo.familiar_id,), nombre=nombre)
            clave = "R5.cuidador_registro" if vinculo.familiar_id == ctx.registrada_por else "R5.contacto_nuevo_listo"
            saludo += " " + self._guion.texto(clave, familiar=nombre)
        self.ia.contabilidad.volcar(db)  # también lee lo ya gastado, para el tope
        con_ia = estado.ia is not None and self.ia.disponible()
        return RespuestaInicio(
            estado.id,
            saludo,
            consentimiento,
            estado.pendiente is not None,
            self._guion.frases_sugeridas(),
            ia_cochi=con_ia and estado.cochi_ia,
            ia_clasificador=con_ia and estado.clasificador_ia,
        )

    def _contexto_ia(self, db: Session, ctx: ContextoPersona, estado: EstadoSesion, ahora: datetime) -> _ContextoIA | None:
        nombres = list(dict.fromkeys([estado.nombre, ctx.persona.nombre_pila]))
        familiares = repo.familiares_conocidos(db, ctx, ahora)
        ficha = repo.ficha_confirmada(db, estado.persona_id)
        try:
            sistema = sistema_cochi(ficha, lambda t: seudonimizar(ocultar_datos(t), nombres, familiares).texto)
        except (OSError, ValueError):  # sin los prompts no hay IA en esta plática
            self.ia.contabilidad.respaldo("sin_prompts")
            return None
        # P20: la persona escribe su ficha a mano; sin teléfonos, correos ni direcciones, como los turnos y el sistema.
        diccionario = seudonimizar(ocultar_datos(ficha.get("diccionario_personal", "(vacío)")), nombres, familiares).texto
        maximo = 2 * get_settings().ia_historial_turnos
        return _ContextoIA(nombres, familiares, sistema, diccionario, deque(maxlen=maximo))

    def turno(self, db: Session, sesion_id: str, persona_id: str, texto: str) -> RespuestaTurno:
        estado = self._obtener(sesion_id, persona_id)
        ahora, config = clock.ahora(), cargar_config()
        ctx = repo.cargar_contexto(db, estado.persona_id)
        seud = estado.ia.seudonimizar(texto) if estado.ia is not None else None
        sensibilizada_antes = estado.sensibilizada

        # Capa 1: crisis, siempre y antes de clasificar (regla 5).
        crisis_turno = evaluar_turno(texto, estado.nivel_crisis, estado.sensibilizada)
        # Capa 2: clasificador, solo con consentimiento (regla 2). La intención siempre es la de palabras clave.
        resultado = self._clasificador.clasificar(texto) if estado.consentimiento else None
        cochi_ia = None
        if resultado is not None and seud is not None:
            # Cochi con IA se pide de una vez, en paralelo con el clasificador, si el turno va a ser plática libre.
            libre = (
                crisis_turno.nivel == NivelCrisis.NINGUNO
                and estado.nivel_crisis == NivelCrisis.NINGUNO
                and estado.pendiente is None
                and resultado.intencion not in _ACCIONES
            )
            if libre and self.ia.puede("cochi", estado.cochi_ia):
                mensajes = [*estado.ia.historial, {"role": "user", "content": seud.texto}]
                cochi_ia = _HILOS.submit(self.ia.responder, estado.ia.sistema, mensajes)
            resultado = self._clasificar_con_ia(estado, seud, resultado)
        self._registrar_turno(estado, crisis_turno.sensibiliza, resultado)

        # El nivel lo decide la capa 1. La «posible crisis» del clasificador con IA (y la marca [CRISIS] de Cochi)
        # sensibiliza el léxico el resto de la plática y activa la pregunta directa (decisión del equipo, 24/11). Si la
        # plática ya estaba sensibilizada, una nueva sospecha de la IA sube a alta (decisión C del 26/11, #36);
        # nunca a inminente y nunca baja el nivel.
        nivel = crisis_turno.nivel
        if nivel.orden < estado.nivel_crisis.orden:
            nivel = estado.nivel_crisis  # nunca baja dentro de la sesión
        if nivel == NivelCrisis.NINGUNO and sensibilizada_antes:
            sospecha, cochi_ia = self._sospecha_ia(resultado, cochi_ia)
            if sospecha:
                nivel = NivelCrisis.ALTA
                self.ia.contabilidad.marca("crisis_por_ia")

        if nivel != NivelCrisis.NINGUNO:
            texto_respuesta = self._turno_en_crisis(db, ctx, estado, nivel, crisis_turno, resultado)
            respuesta = RespuestaTurno(texto_respuesta, True, nivel.value)
        else:
            respuesta = self._turno_normal(db, ctx, estado, texto, resultado, (cochi_ia, seud))
            respuesta = self._con_pregunta_gradual(estado, crisis_turno, resultado, respuesta)

        db.commit()
        dicho = respuesta.respuesta
        if not es_segura(dicho):  # capa 4: si el filtro la rechaza, una frase de respaldo que no se repita
            self.ia.contabilidad.marca("filtro")
            dicho = self._guion.variante("respaldo", estado.vueltas)
            estado.respondio_ia = False
        self.ia.contabilidad.turno("ia" if estado.respondio_ia else "guion")
        estado.respondio_ia = False
        self.ia.contabilidad.volcar(db)
        if estado.ia is not None and seud is not None and nivel == NivelCrisis.NINGUNO:
            estado.ia.historial.append({"role": "user", "content": seud.texto})
            estado.ia.historial.append({"role": "assistant", "content": estado.ia.seudonimizar(dicho).texto})
        return RespuestaTurno(
            dicho,
            respuesta.modo_crisis,
            respuesta.nivel_crisis,
            respuesta.banner,
            respuesta.esperando_confirmacion,
        )

    def terminar(self, db: Session, sesion_id: str, persona_id: str) -> RespuestaCierre:
        estado = self._obtener(sesion_id, persona_id)
        del self._sesiones[sesion_id]
        estado.ia = None  # el historial de la plática se va con ella
        ahora, config = clock.ahora(), cargar_config()
        en_crisis = estado.nivel_crisis != NivelCrisis.NINGUNO
        banner = None

        if estado.consentimiento:
            ctx = repo.cargar_contexto(db, estado.persona_id)
            version = config.version_clasificador
            if estado.modelo_clasificador:
                version = f"{version}+{estado.modelo_clasificador}"
            sesion = self._consolidar(estado, version)
            db.add(sesion)
            db.flush()
            for disparo in evaluar_reglas(ctx, ahora, config, sesion_nueva=sesion):
                if disparo.regla != Regla.R2:
                    continue  # R1 y R4 se aplicaron en el turno
                abierta_antes = ctx.alerta_abierta
                nivel_antes = abierta_antes.nivel if abierta_antes else None
                aplicado = aplicar_disparo(ctx, disparo, ahora, config)
                if aplicado is not None:
                    repo.guardar_disparo(db, aplicado)
                    if sesion.regla_alerta == ReglaAlerta.R2:
                        sesion.alerta_id = aplicado.alerta.id
                    if aplicado.nueva or aplicado.alerta.nivel != nivel_antes:
                        banner = self._banner(db, ctx, aplicado.alerta, ahora)
            clave = "crisis.cierre_crisis" if en_crisis else "cierre"
            guardada = True
        else:
            if estado.revoco:
                db.add(
                    EventoTecnico(
                        persona_id=estado.persona_id,
                        fecha=ahora,
                        tipo=TipoEventoTecnico.SESION_SIN_CONSENTIMIENTO,
                        motivo="Revocó compartir_familiar durante la plática",
                    )
                )
            clave = (
                "crisis.cierre_crisis"
                if en_crisis
                else "cierre_sin_guardar" if estado.revoco else "sin_consentimiento_cierre"
            )
            guardada = False
        db.commit()
        self.ia.contabilidad.volcar(db)
        return RespuestaCierre(self._guion.texto(clave, nombre=estado.nombre), guardada, en_crisis, banner)

    def reiniciar(self) -> None:
        """Al reiniciar la demo se olvidan las pláticas en curso (apuntaban a datos que ya no existen)."""
        self._sesiones.clear()

    def estados_en_memoria(self) -> list[EstadoSesion]:
        """Solo para pruebas de privacidad."""
        return list(self._sesiones.values())

    def verificar(self, sesion_id: str, persona_id: str) -> None:
        """Confirma que la plática existe y es de esta persona sin tocar el turno. El turno por voz lo pide antes
        de mandar el audio a transcribir: el audio de una petición que no procede no sale de la API."""
        self._obtener(sesion_id, persona_id)

    # --- Turnos -----------------------------------------------------------------------------------

    def _obtener(self, sesion_id: str, persona_id: str) -> EstadoSesion:
        self._purgar_inactivas()
        estado = self._sesiones.get(sesion_id)
        if estado is None:
            raise SesionNoEncontrada(sesion_id)
        if estado.persona_id != persona_id:
            raise SesionAjena(sesion_id)
        estado.ultima_actividad = self._tiempo()
        return estado

    @staticmethod
    def _registrar_turno(estado: EstadoSesion, sensibiliza: bool, r: ResultadoTurno | None) -> None:
        if sensibiliza:
            estado.sensibilizada = True
        if r is None:
            return
        estado.turnos.append((r.senal, r.confianza))
        if Subsenal.PERCEPCION_DE_CARGA in r.subsenales:
            estado.sensibilizada = True
            estado.turnos.append((Etiqueta.SOLEDAD, Confianza.MEDIA))  # D4: cuenta como soledad media
        if r.posible_crisis:
            estado.sensibilizada = True  # decisión del 24/11: sensibiliza el léxico, no sube el nivel
        estado.subsenales |= {s.value for s in r.subsenales}
        estado.hubo_malestar_fisico |= Tema.MALESTAR_FISICO in r.temas

    def _turno_en_crisis(self, db, ctx, estado, nivel, crisis_turno, resultado) -> str:
        ahora, config = clock.ahora(), cargar_config()
        anterior = estado.nivel_crisis
        if nivel.orden > anterior.orden:
            disparos = evaluar_reglas(
                ctx, ahora, config, frase_crisis=True, crisis_inminente=nivel == NivelCrisis.INMINENTE
            )
            for disparo in disparos:
                aplicado = aplicar_disparo(ctx, disparo, ahora, config)
                if aplicado is None:
                    continue
                repo.guardar_disparo(db, aplicado)
                estado.aportes.append((Regla.R4, aplicado.alerta.id))
                estado.avisado_en_crisis = True
                primera = repo.primera_persona(ctx, aplicado.alerta, ahora)
                estado.contacto_crisis = repo.nombre_de(
                    db, primera.id if primera else None, primera.tipo if primera else None
                )
        texto, estado.menciones_linea_vida = crisis.responder(
            self._guion,
            crisis.TurnoCrisis(
                nivel_anterior=anterior,
                nivel=nivel,
                pedido_de_metodo=crisis_turno.pedido_de_metodo,
                intencion=resultado.intencion if resultado else None,
                avisado=estado.avisado_en_crisis,
                contacto=estado.contacto_crisis,
                nombre=estado.nombre,
                malestar=resultado is not None and Tema.MALESTAR_FISICO in resultado.temas,
                menciones_linea_vida=estado.menciones_linea_vida,
                max_menciones=config.r4_max_menciones_linea_vida,
                detectado=crisis_turno.nivel != NivelCrisis.NINGUNO,
                vueltas=estado.vueltas,
            ),
        )
        estado.nivel_crisis = nivel
        return texto

    def _turno_normal(self, db, ctx, estado, texto, resultado, cochi_ia=(None, None)) -> RespuestaTurno:
        normal = NivelCrisis.NINGUNO.value
        if estado.pendiente is not None:
            atendido = self._resolver_pendiente(db, ctx, estado, texto)
            if atendido is not None:
                return atendido
        if resultado is not None and resultado.intencion == Intencion.REVOCAR:
            estado.pendiente = _Pendiente("revocacion")
            return RespuestaTurno(self._guion.texto("revocacion.confirmar"), False, normal, None, True)
        if resultado is not None and resultado.intencion == Intencion.AGREGAR_CONTACTO:
            return self._agregar(db, ctx, estado, texto)
        if resultado is not None and resultado.intencion == Intencion.R1_SOLICITUD_AVISO:
            return self._r1(db, ctx, estado, texto)
        return self._platicar(estado, resultado, cochi_ia)

    def _con_pregunta_gradual(self, estado, crisis_turno, resultado, respuesta) -> RespuestaTurno:
        """docs/08 §4, regla 9. Cada turno sensible fuera de crisis ("nadie me necesita", una frase sensible como
        "cansancio de la vida", o la sospecha de la IA) avanza un paso: «¿Se ha sentido mal…?», «Ya veo. Cuénteme
        más…» y, al tercero, la pregunta directa sobre ideas de muerte (P13), una vez por plática. Graduales desde P19
        (#37, decisión del equipo del 27/11), provisionales hasta validarlas con especialistas. Nunca crea alerta: si
        la persona dice que sí, o en cualquier turno dice algo de crisis, la capa 1 va al protocolo en ese turno."""
        percepcion = resultado is not None and Subsenal.PERCEPCION_DE_CARGA in resultado.subsenales
        sospecha_ia = (resultado is not None and resultado.posible_crisis) or estado.sospecha_cochi
        estado.sospecha_cochi = False
        disparador = crisis_turno.sensibiliza or crisis_turno.coincide_sensible or percepcion or sospecha_ia
        if not disparador or estado.pasos_pregunta >= len(PREGUNTAS_GRADUALES) or respuesta.esperando_confirmacion:
            return respuesta
        clave = PREGUNTAS_GRADUALES[estado.pasos_pregunta]
        estado.pasos_pregunta += 1
        texto = f"{respuesta.respuesta} {self._guion.texto(clave)}"
        return RespuestaTurno(texto, False, respuesta.nivel_crisis, respuesta.banner, False)

    def _platicar(self, estado: EstadoSesion, resultado: ResultadoTurno | None, cochi_ia=(None, None)) -> RespuestaTurno:
        futuro, seud = cochi_ia
        if futuro is not None:
            dicho = self._respuesta_ia(estado, futuro, seud)
            if dicho is not None:
                estado.respondio_ia = True
                return RespuestaTurno(dicho, False, NivelCrisis.NINGUNO.value)
        texto, uso_tema = self._guion.respuesta(resultado, estado.indice_tema, estado.vueltas)
        if uso_tema:
            estado.indice_tema += 1
        return RespuestaTurno(texto, False, NivelCrisis.NINGUNO.value)

    def _sospecha_ia(self, resultado: ResultadoTurno | None, futuro: Future | None) -> tuple[bool, Future | None]:
        """¿La IA ve una posible crisis en este turno? Haiku lo dice en la clasificación; Cochi, con [CRISIS]. La
        respuesta de Cochi ya venía en camino: se espera aquí. Si se agota el tiempo, contesta el guion."""
        if resultado is not None and resultado.posible_crisis:
            return True, futuro
        if futuro is None:
            return False, None
        try:
            crudo = futuro.result(timeout=get_settings().ia_espera_cochi_s + 1)
        except EsperaAgotada:
            self.ia.contabilidad.respaldo("cochi_tiempo")
            return False, None
        if crudo is not None and MARCA_CRISIS in crudo:
            self.ia.contabilidad.marca("marca_crisis")
            return True, futuro
        return False, futuro

    def _respuesta_ia(self, estado: EstadoSesion, futuro: Future, seud: Seudonimizado) -> str | None:
        """La respuesta de Cochi con IA ya con nombres, o None para que conteste el guion."""
        try:
            crudo = futuro.result(timeout=get_settings().ia_espera_cochi_s + 1)
        except EsperaAgotada:
            self.ia.contabilidad.respaldo("cochi_tiempo")
            return None
        if crudo is None:
            return None
        if MARCA_CRISIS in crudo:
            # #30: el mismo trato que la «posible crisis»: sensibiliza el léxico y activa la pregunta directa.
            self.ia.contabilidad.marca("marca_crisis")
            estado.sensibilizada = True
            estado.sospecha_cochi = True
            return None
        motivo = revisar_respuesta(crudo)
        if motivo is not None:
            self.ia.contabilidad.respaldo(f"cochi_{motivo}")
            return None
        return reidentificar(crudo, seud.mapa)

    def _clasificar_con_ia(self, estado: EstadoSesion, seud: Seudonimizado, base: ResultadoTurno) -> ResultadoTurno:
        """La señal de Claude Haiku; la intención, la de palabras clave. Si falla, el resultado de palabras clave."""
        if not self.ia.puede("clasificador", estado.clasificador_ia):
            return base
        prompt = prompt_clasificador(
            seud.texto,
            estado.nivel_crisis.value,
            estado.sensibilizada,
            json.dumps(contexto_familiares(estado.ia.familiares), ensure_ascii=False),
            estado.ia.diccionario,
        )
        clasificacion = self.ia.clasificar(prompt)
        if clasificacion is None:
            return base
        modelo = get_settings().ia_modelo_clasificador
        estado.modelo_clasificador = modelo
        return _combinar(base, clasificacion, modelo)

    def _r1(self, db, ctx: ContextoPersona, estado: EstadoSesion, texto: str) -> RespuestaTurno:
        ahora = clock.ahora()
        normal = NivelCrisis.NINGUNO.value
        familiares = repo.familiares_conocidos(db, ctx, ahora)
        # P22 (#54): si nombra a alguien de su lista que todavía no recibe avisos, no se avisa a otra persona.
        sin_acceso = resolver_mencion(texto, repo.familiares_sin_acceso(db, ctx))
        if sin_acceso.caso == CasoMencion.A and resolver_mencion(texto, familiares).caso != CasoMencion.A:
            return self._sin_acceso(db, ctx, estado, sin_acceso.familiar_id)
        if not familiares:
            # Caso C durante una plática: solo apoyo y un tema (decisión del 18/11).
            tema = self._guion.tema(estado.indice_tema)
            estado.indice_tema += 1
            base = self._guion.texto("R1.sin_familiares", nombre=estado.nombre)
            return RespuestaTurno(f"{base} {tema}", False, normal)
        mencion = resolver_mencion(texto, familiares)
        if mencion.caso == CasoMencion.D:
            estado.pendiente = _Pendiente("r1_ambiguo", opciones=mencion.opciones)
            nombres = [repo.nombre_de(db, i, TipoResponsable.FAMILIAR) for i in mencion.opciones[:2]]
            pregunta = self._guion.texto("R1.pregunta_ambigua", opcion_1=nombres[0], opcion_2=nombres[1])
            return RespuestaTurno(pregunta, False, normal, None, True)
        if mencion.caso == CasoMencion.B:
            return self._preguntar_r5(estado, mencion.nombre_mencionado, familiares)
        objetivo = mencion.familiar_id if mencion.caso == CasoMencion.A else familiares[0].id
        return self._crear_r1(db, ctx, estado, objetivo)

    def _sin_acceso(self, db, ctx: ContextoPersona, estado: EstadoSesion, familiar_id: str) -> RespuestaTurno:
        """Nombró a alguien sin acceso: si ya activó su cuenta, Cochi pregunta si se lo da (como D10); si no, lo dice."""
        nombre = repo.nombre_de(db, familiar_id, TipoResponsable.FAMILIAR)
        if ctx.vinculo_de(familiar_id).estado == EstadoVinculo.ACEPTADO:
            estado.pendiente = _Pendiente("autorizar_contacto", opciones=(familiar_id,), nombre=nombre)
            texto = self._guion.texto("R1.sin_acceso", familiar=nombre, nombre=estado.nombre)
            return RespuestaTurno(texto, False, NivelCrisis.NINGUNO.value, None, True)
        return RespuestaTurno(self._guion.texto("R1.sin_cuenta", familiar=nombre, nombre=estado.nombre), False, NivelCrisis.NINGUNO.value)

    def _preguntar_r5(self, estado: EstadoSesion, nombre: str, familiares) -> RespuestaTurno:
        """Caso B: nombra a alguien que no está en su lista; Cochi pide permiso antes de pedírselo al principal."""
        estado.pendiente = _Pendiente("r5", nombre=nombre)
        pregunta = self._guion.texto(
            "R5.no_esta_en_lista", nombre_mencionado=nombre, principal=familiares[0].nombre_pila
        )
        return RespuestaTurno(pregunta, False, NivelCrisis.NINGUNO.value, None, True)

    def _agregar(self, db, ctx: ContextoPersona, estado: EstadoSesion, texto: str) -> RespuestaTurno:
        """P07: "agrega a Fer" / "quiero agregar a alguien". Sin familiares autorizados, el alta es desde
        «Mi familia» (caso C); si nombra a alguien que ya está, lo dice; si no dice el nombre, lo pregunta."""
        familiares = repo.familiares_conocidos(db, ctx, clock.ahora())
        if not familiares:
            return RespuestaTurno(self._guion.texto("agregar.sin_familiares"), False, NivelCrisis.NINGUNO.value)
        return self._pedir_agregar(db, estado, texto, familiares, nombre_para_agregar(texto), preguntar=True)

    def _pedir_agregar(self, db, estado, texto, familiares, nombre_extra, preguntar: bool) -> RespuestaTurno:
        normal = NivelCrisis.NINGUNO.value
        mencion = resolver_mencion(texto, familiares)
        if mencion.caso == CasoMencion.A:
            nombre = repo.nombre_de(db, mencion.familiar_id, TipoResponsable.FAMILIAR)
            return RespuestaTurno(self._guion.texto("agregar.ya_esta", familiar=nombre), False, normal)
        if mencion.caso == CasoMencion.D:
            return RespuestaTurno(self._guion.texto("agregar.ya_estan"), False, normal)
        nombre = mencion.nombre_mencionado if mencion.caso == CasoMencion.B else nombre_extra
        if nombre:
            return self._preguntar_r5(estado, nombre, familiares)
        if preguntar:
            estado.pendiente = _Pendiente("agregar_nombre")
            return RespuestaTurno(self._guion.texto("agregar.pedir_nombre", nombre=estado.nombre), False, normal, None, True)
        return RespuestaTurno(self._guion.texto("agregar.no_entendi"), False, normal)

    def _crear_r1(self, db, ctx, estado, familiar_id: str) -> RespuestaTurno:
        ahora, config = clock.ahora(), cargar_config()
        banner = None
        nombre_familiar = repo.nombre_de(db, familiar_id, TipoResponsable.FAMILIAR)
        if not ctx.compartir_vigente(ahora):
            # P22 (#54): sin el permiso no se avisa (regla 2); Cochi no dice que avisó.
            texto = self._guion.texto("R1.sin_permiso", nombre=estado.nombre, familiar=nombre_familiar)
            return RespuestaTurno(texto, False, NivelCrisis.NINGUNO.value, None)
        for disparo in evaluar_reglas(
            ctx, ahora, config, solicitud_aviso=True, familiar_nombrado=familiar_id
        ):
            aplicado = aplicar_disparo(ctx, disparo, ahora, config)
            if aplicado is not None:
                repo.guardar_disparo(db, aplicado)
                estado.aportes.append((Regla.R1, aplicado.alerta.id))
                banner = Banner(Regla.R1.value, "familiar", nombre_familiar)
        texto = self._guion.texto("R1.confirmacion_inline", nombre=estado.nombre, familiar=nombre_familiar)
        return RespuestaTurno(texto, False, NivelCrisis.NINGUNO.value, banner)

    def _resolver_pendiente(self, db, ctx, estado, texto) -> RespuestaTurno | None:
        pendiente, estado.pendiente = estado.pendiente, None
        normal = NivelCrisis.NINGUNO.value
        ahora, config = clock.ahora(), cargar_config()
        if pendiente.tipo == "revocacion":
            respuesta = es_confirmacion(texto)
            if respuesta is None:
                estado.pendiente = pendiente
                return RespuestaTurno(self._guion.texto("revocacion.confirmar"), False, normal, None, True)
            if not respuesta:
                return RespuestaTurno(self._guion.texto("revocacion.cancelada"), False, normal)
            revocacion = revocar_compartir(ctx, estado.persona_id, ahora)
            db.add(revocacion.consentimiento)
            for evento in revocacion.eventos:
                db.add(evento)
            for alerta in ctx.alertas:
                db.add(alerta)
            estado.consentimiento = False
            estado.revoco = True
            estado.turnos.clear()
            return RespuestaTurno(self._guion.texto("revocacion.hecha"), False, normal)
        if pendiente.tipo == "autorizar_contacto":
            respuesta = es_confirmacion(texto)
            if respuesta is None:
                return None  # no contestó: sigue sin acceso y la plática continúa
            if not respuesta:
                texto_no = self._guion.texto("R5.contacto_sigue_sin_acceso", familiar=pendiente.nombre)
                return RespuestaTurno(texto_no, False, normal)
            vinculo = ctx.vinculo_de(pendiente.opciones[0])
            decidir(vinculo, Decision.AUTORIZAR, ctx.vinculos, ahora, verbal=True)
            db.add(vinculo)
            texto_si = self._guion.texto("R5.contacto_autorizado", familiar=pendiente.nombre)
            # #72: si todavía no tiene a un familiar como contacto para momentos difíciles, Cochi pregunta una vez si
            # quiere que sea quien acaba de autorizar. Solo cambia con su «Sí» (regla 5c).
            if ctx.persona.contacto_dificil_tipo != TipoResponsable.FAMILIAR:
                estado.pendiente = _Pendiente("contacto_dificil", opciones=pendiente.opciones, nombre=pendiente.nombre)
                pregunta = self._guion.texto("R5.contacto_dificil_pregunta", familiar=pendiente.nombre)
                return RespuestaTurno(f"{texto_si} {pregunta}", False, normal, None, True)
            return RespuestaTurno(texto_si, False, normal)
        if pendiente.tipo == "contacto_dificil":
            respuesta = es_confirmacion(texto)
            if respuesta is None:
                return None  # no contestó: se queda como estaba y la plática sigue
            if not respuesta:
                return RespuestaTurno(self._guion.texto("R5.contacto_dificil_sin_cambio"), False, normal)
            persona = ctx.persona
            persona.contacto_dificil_tipo, persona.contacto_dificil_id = TipoResponsable.FAMILIAR, pendiente.opciones[0]
            db.add(persona)
            texto_listo = self._guion.texto("R5.contacto_dificil_listo", familiar=pendiente.nombre)
            return RespuestaTurno(texto_listo, False, normal)
        if pendiente.tipo == "r1_ambiguo":
            familiares = [f for f in repo.familiares_conocidos(db, ctx, ahora) if f.id in pendiente.opciones]
            mencion = resolver_mencion(texto, familiares)
            if mencion.caso == CasoMencion.A:
                return self._crear_r1(db, ctx, estado, mencion.familiar_id)
            return None  # no se aclaró: no se crea la R1 y la plática sigue
        if pendiente.tipo == "agregar_nombre":
            familiares = repo.familiares_conocidos(db, ctx, ahora)
            return self._pedir_agregar(db, estado, texto, familiares, nombre_suelto(texto), preguntar=False)
        if pendiente.tipo == "r5":
            if es_confirmacion(texto):
                principal = repo.familiares_conocidos(db, ctx, ahora)[0].nombre_pila
                aplicado = aplicar_disparo(
                    ctx, Disparo(Regla.R5, None, nombre_solicitado=pendiente.nombre), ahora, config
                )
                if aplicado is not None:
                    repo.guardar_disparo(db, aplicado)
                texto_r5 = self._guion.texto(
                    "R5.confirmado", principal=principal, nombre_mencionado=pendiente.nombre
                )
                return RespuestaTurno(texto_r5, False, normal)
            return None
        return None

    # --- Cierre -----------------------------------------------------------------------------------

    def _consolidar(self, estado: EstadoSesion, version: str) -> Sesion:
        etiqueta, confianza = etiqueta_de_sesion(estado.turnos)
        duracion = max(0, round(self._tiempo() - estado.reloj_real))
        reglas = [r for r, _ in estado.aportes]
        sesion = Sesion(
            persona_id=estado.persona_id,
            inicio=estado.inicio,
            fin=estado.inicio + timedelta(seconds=duracion),
            duracion_seg=duracion,
            consentimiento_aplicado=True,
            etiqueta=etiqueta,
            confianza=confianza,
            subsenales=sorted(estado.subsenales),
            senal_apertura=_senal(estado.turnos[0]) if estado.turnos else None,
            senal_cierre=_senal(estado.turnos[-1]) if estado.turnos else None,
            hubo_malestar_fisico=estado.hubo_malestar_fisico,
            version_clasificador=version,
        )
        if estado.aportes:
            sesion.regla_alerta = ReglaAlerta(reglas[0].value)
            sesion.alerta_id = estado.aportes[0][1]
        return sesion

    @staticmethod
    def _banner(db, ctx: ContextoPersona, alerta, ahora: datetime) -> Banner:
        primera = repo.primera_persona(ctx, alerta, ahora)
        para = "coordinacion" if primera and primera.tipo == TipoResponsable.COORDINACION else "familiar"
        nombre = repo.nombre_de(db, primera.id if primera else None, primera.tipo if primera else None)
        return Banner(alerta.regla.value, para, nombre)


def _senal(turno: tuple[Etiqueta, Confianza]) -> Etiqueta:
    etiqueta, confianza = turno
    return Etiqueta.INCONCLUSO if confianza == Confianza.BAJA else etiqueta


servicio = ServicioConversacion()


def _combinar(base: ResultadoTurno, c: Clasificacion, modelo: str) -> ResultadoTurno:
    return ResultadoTurno(
        senal=Etiqueta("alegría" if c.senal == "alegria" else c.senal),
        confianza=Confianza(c.confianza),
        subsenales=frozenset(Subsenal(x) for x in c.subsenales),
        temas=frozenset(Tema(x) for x in c.temas),
        intencion=base.intencion,  # las acciones las decide el clasificador de palabras clave
        posible_crisis=c.posible_crisis or base.posible_crisis,
        version=modelo,
    )

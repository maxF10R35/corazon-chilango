"""P23 · Notas de la prueba en el celular del 29/11 (docs/DECISIONES_PENDIENTES.md §N, #68–#71)."""

import io
import json
import logging
import threading
import urllib.error
from datetime import timedelta

from sqlmodel import Session, SQLModel, create_engine, select

from app.archivos_semilla import leer_json_semilla
from app.domain import clock
from app.domain import cuentas as dc
from app.domain.cadena import Responsable
from app.domain.estados import SISTEMA
from app.domain.estados import EventoTransicion as Ev
from app.domain.estados import transicionar
from app.domain.permisos import Accion as A
from app.domain.permisos import Actor, Recurso, Rol, puede
from app.domain.plazos import revisar_reloj
from app.domain.reglas import Disparo, aplicar_disparo
from app.models import AparatoAviso, CodigoRecuperacion, Cuenta, SesionApp
from app.models.enums import EstadoAlerta as E
from app.models.enums import NivelAlerta as N
from app.models.enums import Regla
from app.models.enums import TipoCuenta, TipoResponsable
from app.servicios import cuentas as servicio
from app.servicios import push

from tests import api_demo as h
from tests.fabricas import ANA, CONFIG, COORD, MARCO, ROBERTO, alerta, alerta_en, cadena_luis, contexto_luis, en, no_puedo_atender, vinculo

from .test_p21_cuentas import (  # noqa: F401  (fixtures `cuidador_y_carmen` y `real`)
    AVISO,
    PIN_CARMEN,
    con,
    configurar,
    cuidador_y_carmen,
    entrar,
    platica,
    real,
    registrar_cuidador,
)
from .test_p23_avisos_y_correo import (  # noqa: F401  (fixtures `fcm` y `credenciales`)
    TOKEN_LUCIA,
    RespuestaFalsa,
    buzon,
    codigo_del_correo,
    credenciales,
    fcm,
    pedir_codigo,
    poner_pin,
    registrar_aparato,
)

AVISAR_A_LUCIA = "Avísale a mi hija que me llame, por favor."

# --- #68 (b): el mismo teléfono registrado dos veces a la vez -------------------------------------------------------


def test_dos_registros_del_mismo_telefono_a_la_vez_no_fallan(tmp_path):
    """En la prueba del 29/11 la app mandó dos registros a la vez: buscar y luego insertar chocaba con el token único."""
    motor = create_engine(f"sqlite:///{tmp_path / 'base.db'}", connect_args={"check_same_thread": False, "timeout": 30})
    SQLModel.metadata.create_all(motor)
    ahora = clock.ahora_real()
    with Session(motor) as db:
        cuenta = Cuenta(
            usuario_id="F-LUCIA", tipo=TipoCuenta.FAMILIAR, identificador="lucia@ejemplo.com",
            hash_credencial="-", creada_en=ahora, creada_por="F-LUCIA",
        )
        db.add(cuenta)
        db.commit()
        sesion = SesionApp(cuenta_id=cuenta.id, hash_token="h", creada_en=ahora, ultimo_uso=ahora)
        db.add(sesion)
        db.commit()
        ids = (cuenta.id, sesion.id)

    hilos, errores = 6, []
    salida = threading.Barrier(hilos)

    def registrar():
        try:
            with Session(motor) as db:
                cuenta, sesion = db.get(Cuenta, ids[0]), db.get(SesionApp, ids[1])
                salida.wait()
                servicio.registrar_aparato(db, cuenta, sesion, TOKEN_LUCIA, clock.ahora_real())
        except Exception as error:  # noqa: BLE001
            errores.append(type(error).__name__)

    corriendo = [threading.Thread(target=registrar) for _ in range(hilos)]
    for hilo in corriendo:
        hilo.start()
    for hilo in corriendo:
        hilo.join()
    assert errores == []
    with Session(motor) as db:
        assert len(db.exec(select(AparatoAviso)).all()) == 1


def test_registrar_el_mismo_telefono_otra_vez_responde_igual_y_queda_una_vez(cuidador_y_carmen, motor):
    cliente, lucia, _, _ = cuidador_y_carmen
    assert registrar_aparato(cliente, lucia, TOKEN_LUCIA).status_code == 204
    assert registrar_aparato(cliente, lucia, TOKEN_LUCIA).status_code == 204
    with Session(motor) as db:
        assert len(db.exec(select(AparatoAviso)).all()) == 1


# --- #68 (a): el servidor dice qué pasó con cada aviso, sin nombres ni tokens -------------------------------------


def _sin_datos(texto: str) -> None:
    for dato in (TOKEN_LUCIA, "APA91b", "Lucía", "Carmen", "F-", "P-", "@"):
        assert dato not in texto


def test_el_registro_dice_cuantos_avisos_salieron_y_cuanto_tardaron(cuidador_y_carmen, fcm, caplog):
    caplog.set_level(logging.INFO, logger="corazon")
    cliente, lucia, carmen, _ = cuidador_y_carmen
    registrar_aparato(cliente, lucia, TOKEN_LUCIA)
    platica(cliente, carmen, AVISAR_A_LUCIA, "Sí")
    (linea,) = [r.getMessage() for r in caplog.records if r.getMessage().startswith("Avisos push: 1 enviados")]
    assert "0 con error" in linea and " s desde la alerta" in linea
    _sin_datos(caplog.text)


def test_si_quien_recibe_no_tiene_sesion_abierta_en_un_telefono_el_registro_lo_dice(cuidador_y_carmen, fcm, caplog):
    caplog.set_level(logging.INFO, logger="corazon")
    cliente, _, carmen, _ = cuidador_y_carmen
    platica(cliente, carmen, AVISAR_A_LUCIA, "Sí")
    assert fcm.enviados == []
    assert "Avisos push: 1 por avisar sin teléfono registrado" in caplog.text
    _sin_datos(caplog.text)


def test_un_rechazo_de_firebase_queda_con_su_codigo_pero_sin_el_token(credenciales, caplog):
    datos, _ = credenciales
    cuerpo = {"error": {"status": "NOT_FOUND", "message": f"Token {TOKEN_LUCIA}", "details": [{"errorCode": "UNREGISTERED"}]}}

    def abrir(pedido, timeout):
        if pedido.full_url == datos["token_uri"]:
            return RespuestaFalsa(json.dumps({"access_token": "acceso", "expires_in": 3600}).encode())
        raise urllib.error.HTTPError(pedido.full_url, 404, "error", {}, io.BytesIO(json.dumps(cuerpo).encode()))

    caplog.set_level(logging.INFO, logger="corazon")
    assert push.EnviadorFCM(datos, abrir=abrir).enviar(TOKEN_LUCIA) == push.Resultado.INVALIDO
    assert "Firebase no aceptó un aviso: 404 NOT_FOUND UNREGISTERED" in caplog.text
    _sin_datos(caplog.text)


def test_sin_red_el_registro_dice_solo_el_tipo_de_error(credenciales, caplog):
    datos, _ = credenciales

    def abrir(pedido, timeout):
        raise urllib.error.URLError("sin red")

    caplog.set_level(logging.INFO, logger="corazon")
    push.EnviadorFCM(datos, abrir=abrir).enviar(TOKEN_LUCIA)
    assert "No se pudo mandar un aviso push: URLError" in caplog.text


def test_los_registros_de_la_app_se_ven_en_la_consola_desde_info():
    from app import main

    main.registro_visible()
    main.registro_visible()  # al crear la app otra vez no se duplica
    app_registro = logging.getLogger("corazon")
    assert app_registro.level == logging.INFO
    assert sum(getattr(h, "_corazon", False) for h in app_registro.handlers) == 1


# --- #69: «No puedo atender» también para quien la recibió sin ser responsable ------------------------------------

PRINCIPAL = Actor(ANA, Rol.FAMILIAR)
ALTERNO = Actor(MARCO, Rol.FAMILIAR)


def _recurso(a, ctx=None, ahora=None):
    return Recurso(ctx=ctx or contexto_luis(alertas=[a]), alerta=a, ahora=ahora or en(1))


def test_quien_la_recibio_sin_ser_responsable_puede_decir_que_no_puede_atenderla():
    escalada = alerta_en(E.SIN_RESPUESTA)  # la tiene Marco; Ana la recibió antes
    assert puede(PRINCIPAL, A.NO_PUEDO_ATENDER, _recurso(escalada))
    assert not puede(PRINCIPAL, A.ABRIR_ALERTA, _recurso(escalada))


def test_avisado_aparte_en_una_alerta_de_coordinacion_tambien_puede_decir_que_no_puede():
    """La alerta 3 de la prueba del 29/11: R4 alta con Coordinación; Ana la ve porque la persona pidió «avísele»."""
    a = alerta_en(E.PENDIENTE_SEGUIMIENTO_HUMANO, posicion=0, familiar_objetivo_id=COORD)
    a.notificados_adicionales = [ANA]
    assert puede(PRINCIPAL, A.NO_PUEDO_ATENDER, _recurso(a))
    assert not puede(ALTERNO, A.NO_PUEDO_ATENDER, _recurso(a))  # a Marco no le llegó


def test_despues_de_decir_que_no_puede_queda_en_solo_lectura_y_no_lo_repite():
    escalada = alerta_en(E.SIN_RESPUESTA)
    ctx = contexto_luis(alertas=[escalada], acciones=[no_puedo_atender(ANA)])
    for accion in (A.NO_PUEDO_ATENDER, A.ATENDER_ALERTA):
        assert not puede(PRINCIPAL, accion, _recurso(escalada, ctx))
    assert puede(PRINCIPAL, A.VER_ALERTA, _recurso(escalada, ctx))


def test_una_alerta_cerrada_no_admite_no_puedo_atender():
    assert not puede(PRINCIPAL, A.NO_PUEDO_ATENDER, _recurso(alerta(E.ATENDIDA)))


def test_al_pasar_la_alerta_se_salta_a_quien_ya_dijo_que_no_puede():
    cadena = cadena_luis()[:2] + [Responsable(TipoResponsable.FAMILIAR, ROBERTO)] + cadena_luis()[2:]
    a = alerta(E.EN_REVISION)
    eventos = transicionar(a, Ev.NO_PUEDO_ATENDER, ANA, en(1), cadena=cadena, saltar={MARCO})
    assert (a.estado, a.responsable_id, a.posicion_cadena) == (E.SIN_RESPUESTA, ROBERTO, 2)
    assert "se salta" in eventos[-1].motivo


def test_si_todos_los_familiares_que_siguen_dijeron_que_no_pueden_pasa_a_coordinacion():
    a = alerta(E.NOTIFICADA)
    transicionar(a, Ev.VENCER, SISTEMA, en(7), cadena=cadena_luis(), saltar={MARCO})
    assert (a.estado, a.responsable_tipo, a.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, TipoResponsable.COORDINACION, COORD)


def test_al_vencer_el_reloj_tambien_se_salta_a_quien_dijo_que_no_puede():
    a = alerta()
    a.notificados_adicionales = [MARCO]
    ctx = contexto_luis(
        alertas=[a], acciones=[no_puedo_atender(MARCO)],
        vinculos=[vinculo(ANA, 1), vinculo(MARCO, 2), vinculo(ROBERTO, 3)],
    )
    revisar_reloj([ctx], en(6.5), CONFIG)
    assert (a.estado, a.responsable_id) == (E.SIN_RESPUESTA, ROBERTO)


def test_por_la_api_quien_no_es_responsable_dice_que_no_puede_y_la_alerta_sigue_igual(cliente):
    h.platicar(cliente, h.LUIS, "Me siento solo, nadie me visita.")
    (r2,) = h.alertas(cliente, h.ANA)
    h.adelantar(cliente, 6.5)  # vence Ana: la tiene Marco y Ana la sigue viendo
    antes = cliente.get(f"/alertas/{r2['id']}", headers=h.ANA).json()
    assert antes["responsable"]["id"] == "F-MARCO"
    assert "no_puedo_atender" in antes["acciones_permitidas"]
    r = cliente.post(f"/alertas/{r2['id']}/accion", json={"tipo": "no_puedo_atender"}, headers=h.ANA)
    assert r.status_code < 300
    despues = cliente.get(f"/alertas/{r2['id']}", headers=h.ANA).json()
    assert (despues["estado"], despues["responsable"]["id"]) == ("Sin respuesta", "F-MARCO")
    assert len(despues["eventos"]) == len(antes["eventos"])  # no hubo transición
    assert despues["acciones_permitidas"] == []
    assert [a["tipo"] for a in despues["acciones"]] == ["no_puedo_atender"]
    # Marco sigue a cargo y puede atenderla
    assert "llame" in cliente.get(f"/alertas/{r2['id']}", headers=h.MARCO).json()["acciones_permitidas"]


# --- #70: R4 alta con Coordinación como contacto difícil; si no confirma en su plazo, pasa a la familia -------------

COORDINACION = Actor(COORD, Rol.COORDINACION)


def _r4_alta_con_coordinacion(**kwargs):
    ctx = contexto_luis(contacto_dificil=Responsable(TipoResponsable.COORDINACION, COORD), **kwargs)
    a = aplicar_disparo(ctx, Disparo(Regla.R4, N.TRES), en(0), CONFIG).alerta
    a.id = 1
    return ctx, a


def test_si_coordinacion_no_confirma_en_su_plazo_la_r4_alta_pasa_al_principal():
    ctx, a = _r4_alta_con_coordinacion()
    revisar_reloj([ctx], en(1.4), CONFIG)
    assert (a.estado, a.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, COORD)  # todavía en su plazo
    assert not puede(PRINCIPAL, A.VER_ALERTA, _recurso(a, ctx, en(1.4)))
    resultado = revisar_reloj([ctx], en(1.6), CONFIG)
    assert (a.estado, a.responsable_tipo, a.responsable_id) == (E.SIN_RESPUESTA, TipoResponsable.FAMILIAR, ANA)
    assert [(e.de_estado, e.a_estado) for e in resultado.eventos] == [(E.PENDIENTE_SEGUIMIENTO_HUMANO, E.SIN_RESPUESTA)]
    assert "Coordinación no confirmó contacto" in resultado.eventos[0].motivo
    assert puede(PRINCIPAL, A.VER_ALERTA, _recurso(a, ctx, en(1.6)))
    assert puede(PRINCIPAL, A.NO_PUEDO_ATENDER, _recurso(a, ctx, en(1.6)))


def test_mientras_la_tiene_la_familia_coordinacion_la_sigue_viendo_y_puede_atenderla():
    ctx, a = _r4_alta_con_coordinacion()
    revisar_reloj([ctx], en(1.6), CONFIG)
    for accion in (A.VER_ALERTA, A.VER_TELEFONO, A.ATENDER_ALERTA):
        assert puede(COORDINACION, accion, _recurso(a, ctx, en(1.6)))
    transicionar(a, Ev.ATENDER, COORD, en(1.7), motivo="Hablé con él")
    assert a.estado == E.ATENDIDA


def test_sigue_la_jerarquia_y_despues_del_ultimo_familiar_vuelve_a_coordinacion_y_ahi_se_queda():
    ctx, a = _r4_alta_con_coordinacion()
    revisar_reloj([ctx], en(1.6), CONFIG)  # Coordinación → Ana (1.5 h)
    revisar_reloj([ctx], en(2.1), CONFIG)  # Ana → Marco (1.5 h − 1 h = 30 min)
    assert a.responsable_id == MARCO
    revisar_reloj([ctx], en(2.6), CONFIG)  # Marco → Coordinación
    assert (a.estado, a.responsable_tipo, a.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, TipoResponsable.COORDINACION, COORD)
    revisar_reloj([ctx], en(48), CONFIG)  # ya no pasa a nadie más
    assert (a.estado, a.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, COORD)
    for familiar in (PRINCIPAL, ALTERNO):  # quienes la recibieron la siguen viendo y pueden actuar
        assert puede(familiar, A.ATENDER_ALERTA, _recurso(a, ctx, en(48)))


def test_al_pasar_a_la_familia_se_salta_a_quien_ya_dijo_que_no_puede():
    ctx, a = _r4_alta_con_coordinacion()
    a.notificados_adicionales = [ANA]  # la persona pidió «avísele a Ana» y Ana dijo que no puede
    ctx.acciones.append(no_puedo_atender(ANA))
    revisar_reloj([ctx], en(1.6), CONFIG)
    assert (a.estado, a.responsable_id) == (E.SIN_RESPUESTA, MARCO)


def test_si_sube_a_inminente_mientras_la_tiene_la_familia_la_toma_coordinacion():
    ctx, a = _r4_alta_con_coordinacion(aviso_crisis=True)
    revisar_reloj([ctx], en(1.6), CONFIG)  # la tiene Ana
    aplicar_disparo(ctx, Disparo(Regla.R4, N.CUATRO), en(1.7), CONFIG)
    assert (a.estado, a.nivel, a.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, N.CUATRO, COORD)
    for familiar in (PRINCIPAL, ALTERNO):  # inminente: toda la familia la recibe
        assert puede(familiar, A.VER_ALERTA, _recurso(a, ctx, en(1.7)))


def test_una_inminente_con_coordinacion_no_pasa_a_la_familia_al_vencer():
    ctx, a = _r4_alta_con_coordinacion(aviso_crisis=True)
    aplicar_disparo(ctx, Disparo(Regla.R4, N.CUATRO), en(0.5), CONFIG)
    # toda la familia la recibe, también el último (antes, con la cadena [Coordinación, Ana, Marco], Marco no)
    for familiar in (PRINCIPAL, ALTERNO):
        assert puede(familiar, A.VER_ALERTA, _recurso(a, ctx, en(0.5)))
    revisar_reloj([ctx], en(5), CONFIG)
    assert (a.estado, a.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, COORD)


def test_sin_familiares_la_alerta_se_queda_con_coordinacion():
    ctx, a = _r4_alta_con_coordinacion(vinculos=[])
    revisar_reloj([ctx], en(5), CONFIG)
    assert (a.estado, a.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, COORD)


def test_una_alerta_que_llego_a_coordinacion_por_la_jerarquia_no_vuelve_a_la_familia():
    pendiente = alerta_en(E.PENDIENTE_SEGUIMIENTO_HUMANO)  # Ana y Marco ya no respondieron
    ctx = contexto_luis(alertas=[pendiente])
    revisar_reloj([ctx], en(100), CONFIG)
    assert (pendiente.estado, pendiente.responsable_id) == (E.PENDIENTE_SEGUIMIENTO_HUMANO, COORD)


# --- #72: al autorizar a un familiar, Cochi pregunta una vez si será su contacto para momentos difíciles ------------

GUION_R5 = leer_json_semilla("conversacion_guion.json")["R5"]


def _carmen_por_autorizar_a_lucia(real):
    """Lucía registra a Carmen; Carmen entra y da sus permisos, todavía sin autorizar a Lucía."""
    r = registrar_cuidador(real)
    persona_id = r.json()["persona_id"]
    carmen = entrar(real, "5500000012", PIN_CARMEN).json()["token"]
    real.post("/cuentas/aviso", json={"version": AVISO}, headers=con(carmen))
    configurar(real, carmen, persona_id)
    return carmen, persona_id


def _contacto_dificil(real, carmen, persona_id):
    return real.get(f"/personas/{persona_id}", headers=con(carmen)).json()["contacto_dificil"]


def test_al_autorizar_a_lucia_cochi_pregunta_si_sera_su_contacto_y_con_si_queda(real):
    carmen, persona_id = _carmen_por_autorizar_a_lucia(real)
    _, (autoriza, contacto) = platica(real, carmen, "Sí", "Sí")
    assert GUION_R5["contacto_dificil_pregunta"].format(familiar="Lucía") in autoriza["respuesta"]
    assert autoriza["esperando_confirmacion"] is True
    assert contacto["respuesta"] == GUION_R5["contacto_dificil_listo"].format(familiar="Lucía")
    assert _contacto_dificil(real, carmen, persona_id)["nombre_pila"] == "Lucía"


def test_con_no_su_contacto_se_queda_como_estaba(real):
    carmen, persona_id = _carmen_por_autorizar_a_lucia(real)
    _, (_, contacto) = platica(real, carmen, "Sí", "No")
    assert contacto["respuesta"] == GUION_R5["contacto_dificil_sin_cambio"]
    assert _contacto_dificil(real, carmen, persona_id) is None


def test_si_no_contesta_no_cambia_nada_y_la_platica_sigue(real):
    carmen, persona_id = _carmen_por_autorizar_a_lucia(real)
    _, (_, siguiente) = platica(real, carmen, "Sí", "Hoy fui al mercado y compré fruta.")
    assert siguiente["respuesta"] not in (GUION_R5["contacto_dificil_listo"].format(familiar="Lucía"), GUION_R5["contacto_dificil_sin_cambio"])
    assert _contacto_dificil(real, carmen, persona_id) is None


def test_si_su_contacto_es_coordinacion_tambien_pregunta(real):
    carmen, persona_id = _carmen_por_autorizar_a_lucia(real)
    real.put(f"/personas/{persona_id}/contacto-dificil", json={"tipo": "coordinacion"}, headers=con(carmen))
    _, (autoriza, _) = platica(real, carmen, "Sí", "Sí")
    assert GUION_R5["contacto_dificil_pregunta"].format(familiar="Lucía") in autoriza["respuesta"]
    assert _contacto_dificil(real, carmen, persona_id)["nombre_pila"] == "Lucía"


def test_si_ya_tiene_a_un_familiar_como_contacto_no_pregunta(real):
    carmen, persona_id = _carmen_por_autorizar_a_lucia(real)
    platica(real, carmen, "Sí", "Sí")  # Lucía queda como su contacto
    lucia = entrar(real, "lucia@ejemplo.com", "lucia-clave-ficticia").json()["token"]
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    codigo = real.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(lucia)).json()["codigo"]
    real.post("/cuentas/invitacion", json={"codigo": codigo, "contrasena": "fer-clave-ficticia", "aviso_version": AVISO})
    _, (autoriza,) = platica(real, carmen, "Sí")
    assert GUION_R5["contacto_dificil_pregunta"].format(familiar="Fer") not in autoriza["respuesta"]
    assert autoriza["esperando_confirmacion"] is False
    assert _contacto_dificil(real, carmen, persona_id)["nombre_pila"] == "Lucía"


# --- Cierre de P23 · revisión de seguridad del PIN: S1 (cerrar sesiones) y S2 (intentos en un solo paso) ---------

PIN_NUEVO_S1 = "61839027"


def _sigue_abierta(cliente, token) -> bool:
    return cliente.get("/cuentas/yo", headers=con(token)).status_code == 200


def test_s1_con_el_codigo_del_correo_se_cierran_las_sesiones_de_antes(cuidador_y_carmen, buzon):
    cliente, lucia, carmen, _ = cuidador_y_carmen
    assert _sigue_abierta(cliente, carmen)
    pedir_codigo(cliente)
    nueva = poner_pin(cliente, codigo_del_correo(buzon), pin=PIN_NUEVO_S1).json()["token"]
    assert not _sigue_abierta(cliente, carmen)
    assert _sigue_abierta(cliente, nueva)
    assert _sigue_abierta(cliente, lucia)  # solo las de la persona


def test_s1_cuando_el_principal_cambia_el_pin_se_cierran_las_sesiones_de_la_persona(cuidador_y_carmen):
    cliente, lucia, carmen, persona_id = cuidador_y_carmen
    assert cliente.put(f"/personas/{persona_id}/pin", json={"pin": PIN_NUEVO_S1}, headers=con(lucia)).status_code == 200
    assert not _sigue_abierta(cliente, carmen)
    assert _sigue_abierta(cliente, lucia)
    assert entrar(cliente, "5500000012", PIN_NUEVO_S1).status_code == 200


def _persona_con_codigo(tmp_path, codigo="11112222"):
    motor = create_engine(f"sqlite:///{tmp_path / 'base.db'}", connect_args={"check_same_thread": False, "timeout": 30})
    SQLModel.metadata.create_all(motor)
    ahora = clock.ahora_real()
    with Session(motor) as db:
        cuenta = Cuenta(
            usuario_id="P-CARMEN", tipo=TipoCuenta.PERSONA_MAYOR, identificador="5500000012",
            hash_credencial=dc.hash_credencial("40271958"), creada_en=ahora, creada_por="P-CARMEN",
        )
        db.add(cuenta)
        db.commit()
        db.add(CodigoRecuperacion(cuenta_id=cuenta.id, hash_codigo=dc.hash_credencial(codigo), expira_en=ahora + timedelta(minutes=30)))
        db.commit()
    return motor


def _a_la_vez(motor, codigo, hilos=6):
    salida, resultados = threading.Barrier(hilos), []

    def intentar():
        with Session(motor) as db:
            salida.wait()
            try:
                servicio.recuperar_pin(db, telefono="5500000012", codigo=codigo, pin=PIN_NUEVO_S1, ahora=clock.ahora_real())
                resultados.append("entró")
            except servicio.CodigoNoValido:
                resultados.append("no")

    corriendo = [threading.Thread(target=intentar) for _ in range(hilos)]
    for hilo in corriendo:
        hilo.start()
    for hilo in corriendo:
        hilo.join()
    return resultados


def test_s2_muchos_intentos_equivocados_a_la_vez_no_pasan_de_tres(tmp_path):
    motor = _persona_con_codigo(tmp_path)
    assert _a_la_vez(motor, "99999999") == ["no"] * 6
    with Session(motor) as db:
        assert db.exec(select(CodigoRecuperacion)).one().intentos == dc.RECUPERACION_INTENTOS
    assert _a_la_vez(motor, "11112222", hilos=1) == ["no"]  # ya no sirve aunque sea el correcto


def test_s2_el_codigo_correcto_a_la_vez_solo_entra_una_vez(tmp_path):
    motor = _persona_con_codigo(tmp_path)
    assert sorted(_a_la_vez(motor, "11112222")) == ["entró"] + ["no"] * 5

"""P22 · Ajustes de la prueba en modo real (DECISIONES §K): el aviso por nombre que no llegó (#54), teléfonos de 10
dígitos y cualquier celular (#57), «Llamar» y «Pedir que me llame» en Mi familia (#55, docs/03 caso 25) y las frases
de acompañamiento después del aviso de crisis (#58, docs/08 §4 reglas 8 y 10)."""

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, select

from app.archivos_semilla import leer_json_semilla
from app.db import migrar
from app.domain.telefono import normalizar_telefono
from app.models import Alerta, Cuenta, Familiar, Persona

from .test_p21_cuentas import AVISO, con, configurar, entrar, platica, real  # noqa: F401  (fixture `real`)

PIN = "27053194"
ACOMPANAMIENTO = leer_json_semilla("conversacion_guion.json")["crisis"]["acompanamiento"]


def violeta_y_ramon(cliente):
    """Violeta registra a su papá Ramón; él entra, acepta el aviso, da sus permisos y la autoriza con Cochi."""
    r = cliente.post("/cuentas/registro/cuidador", json={
        "nombre": "Violeta", "telefono": "5512345678", "correo": "violeta@ejemplo.com", "contrasena": "violeta-clave",
        "parentesco": "hija", "persona": {"nombre": "Ramón", "telefono": "5587654321", "pin": PIN}, "aviso_version": AVISO,
    })
    assert r.status_code == 201, r.text
    violeta, persona_id = r.json()["token"], r.json()["persona_id"]
    ramon = entrar(cliente, "5587654321", PIN).json()["token"]
    cliente.post("/cuentas/aviso", json={"version": AVISO}, headers=con(ramon))
    configurar(cliente, ramon, persona_id)
    platica(cliente, ramon, "Sí")
    return violeta, ramon, persona_id


# --- #54: el aviso por nombre ----------------------------------------------------------------------------------------


def test_un_aviso_pedido_por_nombre_llega_a_violeta(real):
    violeta, ramon, _ = violeta_y_ramon(real)
    _, (respuesta,) = platica(real, ramon, "Avísale a Violeta que me llame, por favor.")
    assert "Violeta" in respuesta["respuesta"]
    (alerta,) = real.get("/alertas", headers=con(violeta)).json()["alertas"]
    assert (alerta["regla"], alerta["estado"]) == ("R1", "Notificada")


def test_con_un_aviso_de_crisis_abierto_la_peticion_queda_en_ese_aviso_y_violeta_lo_ve(real):
    """Una R1 no abre otra alerta mientras hay una de bienestar abierta de nivel mayor (docs/01 §3): se suma como
    evidencia y Violeta queda notificada de la abierta, así que lo que dice Cochi es cierto."""
    violeta, ramon, _ = violeta_y_ramon(real)
    platica(real, ramon, "A veces quisiera ya no estar vivo")
    _, (respuesta,) = platica(real, ramon, "Avísale a Violeta que me llame.")
    assert [a["regla"] for a in real.get("/alertas", headers=con(violeta)).json()["alertas"]] == ["R4"]
    assert "Violeta" in respuesta["respuesta"]


def test_sin_permiso_de_compartir_cochi_no_dice_que_aviso(real):
    """Sin «Compartir con mi familia» no se crea el aviso (regla 2) y Cochi no dice que avisó."""
    violeta, ramon, persona_id = violeta_y_ramon(real)
    real.put(f"/personas/{persona_id}/consentimientos/compartir_familiar", json={"vigente": False}, headers=con(ramon))
    _, (respuesta,) = platica(real, ramon, "Avísale a Violeta que me llame.")
    assert "le aviso" not in respuesta["respuesta"]
    assert real.get("/alertas", headers=con(violeta)).json()["alertas"] == []


def test_un_familiar_en_la_lista_sin_acceso_no_se_trata_como_si_no_estuviera(real):
    """#54: Fer ya activó su cuenta pero Ramón no le ha dado acceso. Pedir «avísale a Fer» no debe decir que no está
    en su lista (ni pedir que lo agreguen): Cochi explica que todavía no tiene acceso y le pregunta si se lo da."""
    violeta, ramon, persona_id = violeta_y_ramon(real)
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5511112222", "correo": "fer@ejemplo.com"}
    codigo = real.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(violeta)).json()["codigo"]
    real.post("/cuentas/invitacion", json={"codigo": codigo, "contrasena": "fer-clave-ficticia", "aviso_version": AVISO})
    inicio = real.post("/sesiones/iniciar", headers=con(ramon)).json()
    pedido = real.post(f"/sesiones/{inicio['sesion_id']}/turno", json={"texto": "Avísale a Fer que me llame"}, headers=con(ramon)).json()
    assert "Violeta" not in pedido["respuesta"]  # antes el aviso se iba al principal
    assert "Fer todavía no puede recibir avisos" in pedido["respuesta"] and pedido["esperando_confirmacion"]
    assert real.get("/alertas", headers=con(violeta)).json()["alertas"] == []
    si = real.post(f"/sesiones/{inicio['sesion_id']}/turno", json={"texto": "Sí"}, headers=con(ramon)).json()
    assert "Fer ya podrá ver" in si["respuesta"]


# --- #57: teléfonos de 10 dígitos, cualquier celular -----------------------------------------------------------------


@pytest.mark.parametrize(
    ("escrito", "guardado"),
    [("5512345678", "5512345678"), ("55 1234 5678", "5512345678"), ("+52 55 1234 5678", "5512345678"), ("3312345678", "3312345678"), ("+525500000441", "5500000441")],
)
def test_cualquier_celular_de_10_digitos_se_guarda_sin_52(escrito, guardado):
    assert normalizar_telefono(escrito) == guardado


@pytest.mark.parametrize("escrito", ["551234567", "55123456789", "0512345678", "55-1234-5678", "55 1234 567a", ""])
def test_un_telefono_que_no_son_10_digitos_se_rechaza(escrito):
    with pytest.raises(ValueError):
        normalizar_telefono(escrito)


def test_al_arrancar_las_bases_anteriores_quedan_con_10_digitos():
    motor = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(motor)
    with motor.begin() as c:
        c.execute(text("INSERT INTO persona (id, alias, nombre_pila, alcaldia, telefono, activa) VALUES ('P-1', 'A', 'A', 'X', '+52 55 0000 0012', 1)"))
        c.execute(text("INSERT INTO familiar (id, nombre_pila, telefono, correo, apodos) VALUES ('F-A', 'A', '+52 55 0000 0101', 'a@ejemplo.com', '[]')"))
        c.execute(text("INSERT INTO cuenta (usuario_id, tipo, identificador, hash_credencial, creada_en, creada_por, intentos_fallidos, pin_cambio_avisado) VALUES ('P-1', 'persona_mayor', '+52 55 0000 0012', 'x', '2026-11-28', 'P-1', 0, 0)"))
    migrar(motor)
    with Session(motor) as db:
        assert db.get(Persona, "P-1").telefono == "5500000012"
        assert db.get(Familiar, "F-A").telefono == "5500000101"
        assert db.exec(select(Cuenta)).one().identificador == "5500000012"


def test_se_registra_y_entra_con_un_celular_cualquiera(real):
    violeta, ramon, persona_id = violeta_y_ramon(real)
    assert entrar(real, "55 8765 4321", PIN).status_code == 200


# --- #55: Mi familia con «Llamar» y «Pedir que me llame» (caso 25) -------------------------------------------------


def test_la_persona_ve_el_telefono_solo_de_sus_familiares_autorizados(real):
    violeta, ramon, persona_id = violeta_y_ramon(real)
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5511112222", "correo": "fer@ejemplo.com"}
    real.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(violeta))
    vinculos = {v["nombre_pila"]: v for v in real.get(f"/personas/{persona_id}/vinculos", headers=con(ramon)).json()}
    assert vinculos["Violeta"]["telefono"] == "5512345678"
    assert vinculos["Fer"].get("telefono") is None  # invitado: sin teléfono
    # El familiar principal sigue sin ver teléfonos en Contactos.
    assert all("telefono" not in v for v in real.get(f"/personas/{persona_id}/vinculos", headers=con(violeta)).json())


def test_pedir_que_me_llame_crea_la_r1_a_ese_familiar(real):
    violeta, ramon, persona_id = violeta_y_ramon(real)
    familiar_id = next(v["familiar_id"] for v in real.get(f"/personas/{persona_id}/vinculos", headers=con(ramon)).json())
    r = real.post(f"/personas/{persona_id}/pedir-llamada", json={"familiar_id": familiar_id}, headers=con(ramon))
    assert r.status_code == 201, r.text
    assert r.json()["familiar"] == "Violeta" and r.json()["avisado"] is True
    (alerta,) = real.get("/alertas", headers=con(violeta)).json()["alertas"]
    assert (alerta["regla"], alerta["nivel"], alerta["estado"]) == ("R1", 1, "Notificada")


def test_pedir_que_me_llame_a_alguien_no_autorizado_es_409_y_solo_lo_pide_la_persona(real):
    violeta, ramon, persona_id = violeta_y_ramon(real)
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5511112222", "correo": "fer@ejemplo.com"}
    fer_id = real.post(f"/personas/{persona_id}/contactos", json=fer, headers=con(violeta)).json()["familiar_id"]
    assert real.post(f"/personas/{persona_id}/pedir-llamada", json={"familiar_id": fer_id}, headers=con(ramon)).status_code == 409
    assert real.post(f"/personas/{persona_id}/pedir-llamada", json={"familiar_id": fer_id}, headers=con(violeta)).status_code == 403


def test_sin_permiso_de_compartir_no_se_crea_y_lo_dice(real):
    violeta, ramon, persona_id = violeta_y_ramon(real)
    familiar_id = next(v["familiar_id"] for v in real.get(f"/personas/{persona_id}/vinculos", headers=con(ramon)).json())
    real.put(f"/personas/{persona_id}/consentimientos/compartir_familiar", json={"vigente": False}, headers=con(ramon))
    r = real.post(f"/personas/{persona_id}/pedir-llamada", json={"familiar_id": familiar_id}, headers=con(ramon))
    assert r.status_code == 409 and r.json()["detail"]["motivo"] == "sin_consentimiento"


# --- #58: acompañamiento después del aviso de crisis ---------------------------------------------------------------


def test_hay_10_frases_de_acompanamiento_aprobadas():
    assert len(ACOMPANAMIENTO) == 10 and all("{nombre}" in f or f for f in ACOMPANAMIENTO)


def test_despues_del_aviso_cochi_dice_una_frase_distinta_por_turno(bd, servicio):
    from .test_conversacion import platicar as platicar_bd

    _, respuestas = platicar_bd(bd, servicio, "P-0031", "A veces quisiera ya no estar vivo", "No sé", "Sigo aquí", "Mmm", "Ajá")
    siguientes = [r.respuesta for r in respuestas[1:]]
    assert len(set(siguientes)) == 4  # ninguna se repite
    for r, frase in zip(siguientes, ACOMPANAMIENTO):
        assert frase.format(nombre="Frank") in r
    assert all(r.modo_crisis for r in respuestas)


def test_en_inminente_rotan_las_frases_y_la_guia_vuelve_solo_con_otra_frase_de_crisis(bd, servicio):
    from app.conversation.guion import GuionDemo
    from .test_conversacion import platicar as platicar_bd

    g = GuionDemo()
    guia = g.texto("crisis.cambio_de_lugar")
    _, respuestas = platicar_bd(
        bd, servicio, "P-0007", "Ya no quiero vivir", "Estoy solo, no hay nadie en casa", "No sé", "Ajá", "Ya no quiero vivir"
    )
    assert respuestas[1].nivel_crisis == "inminente" and guia in respuestas[1].respuesta
    assert guia not in respuestas[2].respuesta and ACOMPANAMIENTO[0].format(nombre="Luis") in respuestas[2].respuesta
    assert guia not in respuestas[3].respuesta and ACOMPANAMIENTO[1] in respuestas[3].respuesta
    assert guia in respuestas[4].respuesta  # el léxico vuelve a detectar crisis: la guía de seguridad otra vez

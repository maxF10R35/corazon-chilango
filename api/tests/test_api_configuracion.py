"""Configuración inicial con Cochi (D13, docs/01 §1): permisos uno por uno, contacto para momentos difíciles,
domicilio de emergencia, ficha desde el formulario y, sin familiares, alta del primero (caso C de docs/09).
Doña Chelo (P-0044) es la persona de la semilla en su primer uso."""

from sqlmodel import Session, select

from app.models import Consentimiento, RasgoFicha
from tests.api_demo import CARMEN, CHELO, COORD, DEMO, FRANK, ROSA, SALVADOR, alertas, iniciar, platicar

PERMISOS_DE_LA_CONFIGURACION = (
    "compartir_familiar",
    "medicamentos",
    "escalamiento_coordinacion",
    "aviso_en_crisis",
    "domicilio_emergencia",
)


def resumen(cliente, quien, persona_id):
    return cliente.get(f"/personas/{persona_id}", headers=quien).json()


def permiso(cliente, quien, persona_id, tipo, vigente, **extra):
    return cliente.put(
        f"/personas/{persona_id}/consentimientos/{tipo}", json={"vigente": vigente, **extra}, headers=quien
    )


def filas(motor, persona_id):
    with Session(motor) as bd:
        return bd.exec(select(Consentimiento).where(Consentimiento.persona_id == persona_id)).all()


# --- Primer uso ---------------------------------------------------------------------------------------------


def test_solo_doña_chelo_tiene_la_configuracion_pendiente(cliente):
    assert resumen(cliente, CHELO, "P-0044")["configuracion_pendiente"] is True
    for quien, persona_id in ((CARMEN, "P-0012"), (ROSA, "P-0021"), (FRANK, "P-0031")):
        assert resumen(cliente, quien, persona_id)["configuracion_pendiente"] is False


def test_un_no_en_la_configuracion_queda_registrado_sin_fecha_de_otorgamiento(cliente, motor):
    respuesta = permiso(cliente, CHELO, "P-0044", "compartir_familiar", False)
    assert respuesta.status_code == 200
    assert respuesta.json() == {
        "tipo": "compartir_familiar",
        "vigente": False,
        "otorgado_en": None,
        "vence_en": None,
        "revocado_en": None,
    }
    (fila,) = filas(motor, "P-0044")
    assert (fila.vigente, fila.otorgado_en) == (False, None)
    assert resumen(cliente, CHELO, "P-0044")["configuracion_pendiente"] is False
    # Repetir la misma respuesta no agrega filas al historial.
    permiso(cliente, CHELO, "P-0044", "compartir_familiar", False)
    assert len(filas(motor, "P-0044")) == 1


def test_un_no_a_un_permiso_ya_respondido_no_agrega_otra_fila(cliente, motor):
    antes = len(filas(motor, "P-0012"))
    permiso(cliente, CARMEN, "P-0012", "ubicacion", False)  # Carmen ya tiene su fila de ubicación sin otorgar
    assert len(filas(motor, "P-0012")) == antes


def test_primer_uso_completo_de_doña_chelo_con_alta_del_primer_familiar(cliente):
    for tipo in PERMISOS_DE_LA_CONFIGURACION:
        assert permiso(cliente, CHELO, "P-0044", tipo, True).status_code == 200
    domicilio = {"domicilio": "Calle Ficticia 44, Col. Ejemplo, Coyoacán (dato ficticio)"}
    assert cliente.put("/personas/P-0044/domicilio-emergencia", json=domicilio, headers=CHELO).status_code == 200
    contacto = {"tipo": "coordinacion"}
    assert cliente.put("/personas/P-0044/contacto-dificil", json=contacto, headers=CHELO).status_code == 200
    for campo, valor in (("nombre_preferido", "Chelo"), ("trato", "usted"), ("temas_que_alegran", "sus nietos")):
        respuesta = cliente.post("/personas/P-0044/ficha", json={"campo": campo, "valor": valor}, headers=CHELO)
        assert respuesta.status_code == 201
    primer_familiar = {"nombre_pila": "Paty", "parentesco": "hija", "telefono": "+52 55 0000 0441", "correo": "paty@ejemplo.com"}
    assert cliente.post("/personas/P-0044/contactos", json=primer_familiar, headers=CHELO).status_code == 201

    datos = resumen(cliente, CHELO, "P-0044")
    assert datos["configuracion_pendiente"] is False
    assert set(PERMISOS_DE_LA_CONFIGURACION) <= set(datos["permisos_activos"])
    assert datos["contacto_dificil"] == {"tipo": "coordinacion", "id": "C-COY01", "nombre_pila": None}
    assert datos["domicilio_emergencia"] == domicilio["domicilio"]
    assert datos["nombre"] == "Chelo"
    assert "Chelo" in iniciar(cliente, CHELO)["saludo"]
    (enlace,) = cliente.get("/demo/enlaces", headers=DEMO).json()
    assert enlace["correo"] == "paty@ejemplo.com"


# --- Contacto para momentos difíciles ---------------------------------------------------------------------


def test_frank_elige_a_salvador_como_contacto_para_momentos_dificiles(cliente):
    respuesta = cliente.put("/personas/P-0031/contacto-dificil", json={"tipo": "familiar", "familiar_id": "F-SALVADOR"}, headers=FRANK)
    assert respuesta.status_code == 200
    assert resumen(cliente, FRANK, "P-0031")["contacto_dificil"] == {"tipo": "familiar", "id": "F-SALVADOR", "nombre_pila": "Salvador"}
    platicar(cliente, FRANK, "A veces quisiera ya no estar vivo")
    (r4,) = alertas(cliente, SALVADOR)
    assert (r4["nivel"], r4["responsable"]["id"]) == (3, "F-SALVADOR")


def test_con_coordinacion_como_contacto_la_r4_alta_va_directo_a_coordinacion(cliente):
    cliente.put("/personas/P-0031/contacto-dificil", json={"tipo": "coordinacion"}, headers=FRANK)
    platicar(cliente, FRANK, "A veces quisiera ya no estar vivo")
    (r4,) = alertas(cliente, COORD)
    assert (r4["nivel"], r4["estado"]) == (3, "Pendiente de seguimiento humano")


def test_el_contacto_dificil_debe_ser_un_familiar_autorizado(cliente):
    for familiar_id in ("F-ROBERTO", "F-NADIE"):  # Roberto es de Luis; F-NADIE no existe
        cuerpo = {"tipo": "familiar", "familiar_id": familiar_id}
        assert cliente.put("/personas/P-0031/contacto-dificil", json=cuerpo, headers=FRANK).status_code == 422
    assert cliente.put("/personas/P-0031/contacto-dificil", json={"tipo": "familiar"}, headers=FRANK).status_code == 422


def test_coordinacion_como_contacto_pide_el_aviso_a_coordinacion(cliente):
    respuesta = cliente.put("/personas/P-0044/contacto-dificil", json={"tipo": "coordinacion"}, headers=CHELO)
    assert respuesta.status_code == 409


def test_la_persona_puede_quitar_su_contacto_dificil(cliente):
    assert cliente.put("/personas/P-0031/contacto-dificil", json={"tipo": None}, headers=FRANK).status_code == 200
    assert resumen(cliente, FRANK, "P-0031")["contacto_dificil"] is None


def test_solo_la_persona_elige_su_contacto_dificil(cliente):
    cuerpo = {"tipo": "familiar", "familiar_id": "F-SALVADOR"}
    assert cliente.put("/personas/P-0031/contacto-dificil", json=cuerpo, headers=SALVADOR).status_code == 403
    assert cliente.put("/personas/P-0031/contacto-dificil", json=cuerpo, headers=CARMEN).status_code == 403


# --- Domicilio de emergencia ------------------------------------------------------------------------------


def test_el_domicilio_pide_su_consentimiento_vigente(cliente):
    cuerpo = {"domicilio": "Calle Ficticia 44 (dato ficticio)"}
    assert cliente.put("/personas/P-0044/domicilio-emergencia", json=cuerpo, headers=CHELO).status_code == 409
    assert resumen(cliente, CHELO, "P-0044")["domicilio_emergencia"] is None


def test_frank_cambia_su_domicilio_y_al_retirar_el_permiso_se_borra(cliente):
    cuerpo = {"domicilio": "Avenida Inventada 7, Coyoacán (dato ficticio)"}
    respuesta = cliente.put("/personas/P-0031/domicilio-emergencia", json=cuerpo, headers=FRANK)
    assert respuesta.status_code == 200 and respuesta.json() == {"domicilio_emergencia": cuerpo["domicilio"]}
    permiso(cliente, FRANK, "P-0031", "domicilio_emergencia", False)
    assert resumen(cliente, FRANK, "P-0031")["domicilio_emergencia"] is None


def test_solo_la_persona_registra_su_domicilio(cliente):
    cuerpo = {"domicilio": "Calle Ficticia 1 (dato ficticio)"}
    assert cliente.put("/personas/P-0031/domicilio-emergencia", json=cuerpo, headers=SALVADOR).status_code == 403
    assert cliente.put("/personas/P-0031/domicilio-emergencia", json={"domicilio": ""}, headers=FRANK).status_code == 422


# --- Ficha desde el formulario inicial --------------------------------------------------------------------


def test_lo_que_la_persona_dice_de_si_misma_queda_confirmado_con_origen_formulario(cliente):
    rasgo = cliente.post("/personas/P-0044/ficha", json={"campo": "nombre_preferido", "valor": "Chelo"}, headers=CHELO).json()
    assert (rasgo["campo"], rasgo["valor"], rasgo["origen"], rasgo["estado"]) == (
        "nombre_preferido",
        "Chelo",
        "formulario",
        "confirmado",
    )
    assert rasgo["confirmado_en"] is not None


def test_nombre_y_trato_se_reemplazan_y_los_temas_se_acumulan(cliente, motor):
    for campo, valor in (
        ("nombre_preferido", "Chelo"),
        ("nombre_preferido", "Chelito"),
        ("trato", "usted"),
        ("trato", "tú"),
        ("temas_que_alegran", "sus nietos"),
        ("temas_que_alegran", "las plantas"),
    ):
        cliente.post("/personas/P-0044/ficha", json={"campo": campo, "valor": valor}, headers=CHELO)
    with Session(motor) as bd:
        rasgos = bd.exec(select(RasgoFicha).where(RasgoFicha.persona_id == "P-0044")).all()
    por_campo = sorted((r.campo.value, r.valor) for r in rasgos)
    assert por_campo == [
        ("nombre_preferido", "Chelito"),
        ("temas_que_alegran", "las plantas"),
        ("temas_que_alegran", "sus nietos"),
        ("trato", "tú"),
    ]


def test_el_nombre_que_dice_la_persona_reemplaza_uno_propuesto_o_editado(cliente):
    cliente.post("/personas/P-0031/ficha", json={"campo": "nombre_preferido", "valor": "Don Frank"}, headers=FRANK)
    nombres = [r for r in cliente.get("/personas/P-0031/ficha", headers=FRANK).json() if r["campo"] == "nombre_preferido"]
    assert [(r["valor"], r["estado"]) for r in nombres] == [("Don Frank", "confirmado")]


def test_el_formulario_solo_acepta_sus_campos_y_trato_usted_o_tu(cliente):
    for cuerpo in (
        {"campo": "habitual", "valor": "habla de sus dolores"},  # lo propone la IA, no el formulario
        {"campo": "trato", "valor": "vos"},
        {"campo": "nombre_preferido", "valor": ""},
    ):
        assert cliente.post("/personas/P-0044/ficha", json=cuerpo, headers=CHELO).status_code == 422


def test_solo_la_persona_llena_su_formulario(cliente):
    cuerpo = {"campo": "nombre_preferido", "valor": "Paco"}
    assert cliente.post("/personas/P-0031/ficha", json=cuerpo, headers=SALVADOR).status_code == 403

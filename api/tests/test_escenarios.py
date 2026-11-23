"""Escenarios de docs/05 por la API, paso por paso (P10). Cada prueba empieza como la demo («Antes de empezar: Panel
de demo → Reiniciar datos»): `POST /demo/reset` con la base y el reloj recién reiniciados. Cada paso cambia de persona
con `X-Demo-User` y lleva el número del guion. Solo se revisa lo que la API entrega; los textos de pantalla los arma
la app con es-MX.ts. Los escenarios 1 a 5 son el criterio de P10; del 6 al 10 se trajeron aquí desde otros archivos
para que todo el guion viva en un solo lugar (docs/05)."""

import pytest
from sqlmodel import Session, select

from app.models import Alerta, Sesion, Vinculo
from app.models.enums import EstadoAlerta, EstadoVinculo, Regla
from tests.api_demo import (
    ANA,
    CARMEN,
    CHELO,
    COORD,
    DEMO,
    ELENA,
    FER,
    FRANK,
    LUCIA,
    LUIS,
    MARCO,
    ROBERTO,
    ROSA,
    SALVADOR,
    TONO,
    adelantar,
    alertas,
    iniciar,
)

HORA = 3600
FRASE_CARMEN = "Amanecí tranquila, salí a caminar al jardín."
FRASE_LUIS = "Me siento solo, nadie me visita."


@pytest.fixture(autouse=True)
def demo_reiniciada(cliente):
    respuesta = cliente.post("/demo/reset", headers=DEMO)
    assert respuesta.status_code == 200 and respuesta.json()["reloj"] == "2026-11-23T09:00:00-06:00"


def turno(cliente, quien, sesion, texto):
    respuesta = cliente.post(f"/sesiones/{sesion['sesion_id']}/turno", json={"texto": texto}, headers=quien)
    assert respuesta.status_code == 200
    return respuesta.json()


def terminar(cliente, quien, sesion):
    respuesta = cliente.post(f"/sesiones/{sesion['sesion_id']}/terminar", headers=quien)
    assert respuesta.status_code == 200
    return respuesta.json()


def bitacora(cliente):
    return cliente.get("/demo/bitacora", headers=DEMO).json()


def de_la_persona(cliente, familiar, persona_id):
    (vista,) = [p for p in cliente.get("/familiar/personas", headers=familiar).json() if p["persona_id"] == persona_id]
    return vista


# --- Escenario 1 · Conversación normal sin alerta (Doña Carmen) ----------------------------------------------


def test_escenario_1_carmen_platica_sin_alerta_y_solo_se_guarda_como_se_sintio(cliente):
    platicas_antes = len(bitacora(cliente)["sesiones"])

    # 1. Entrar como Carmen: «¡Hola, Carmen!», permisos activos, recordatorio 19:30 Calcio.
    a = cliente.get("/personas/P-0012", headers=CARMEN).json()
    assert a["nombre_pila"] == "Carmen" and "compartir_familiar" in a["permisos_activos"]
    recordatorio = a["proximo_recordatorio"]
    assert (recordatorio["hora"], recordatorio["medicamento"], recordatorio["es_hoy"]) == ("19:30", "Calcio", True)

    # 2. «Toque y hable»: el asistente saluda y pregunta cómo amaneció.
    sesion = iniciar(cliente, CARMEN)
    assert sesion["consentimiento"] is True
    assert "Carmen" in sesion["saludo"] and "amaneció" in sesion["saludo"]

    # 3. Carmen platica: responde con interés y pregunta por sus plantas, sin crisis ni aviso.
    respuesta = turno(cliente, CARMEN, sesion, FRASE_CARMEN)
    assert "plantas" in respuesta["respuesta"]
    assert (respuesta["modo_crisis"], respuesta["banner"]) == (False, None)

    # 4. «Terminar plática»: «Guardé solo cómo se sintió hoy, no lo que me contó.»
    cierre = terminar(cliente, CARMEN, sesion)
    assert cierre["guardada"] is True and cierre["banner"] is None
    assert "Guardé solo cómo se sintió hoy, no lo que me contó." in cierre["cierre"]

    # 5. Lucía: días sin confianza (uno inconcluso), resumen con confianza, 6 de 7 días con plática, sin alertas.
    tendencia = cliente.get("/mis/tendencia/P-0012", headers=LUCIA).json()
    assert tendencia["resumen"] == {"senal": "tranquilidad", "dias": 3, "de": 7, "confianza": "media"}
    assert [d["mostrar_como"] for d in tendencia["dias"]].count("inconcluso") == 1
    assert all("confianza" not in d for d in tendencia["dias"])
    assert cliente.get("/mis/continuidad/P-0012", headers=LUCIA).json() == {"dias_con_platica": 6, "de": 7}
    assert alertas(cliente, LUCIA) == []

    # 6. Panel → bitácora: la plática con etiqueta, confianza y versión, regla de alerta 0 y sin texto.
    registro = bitacora(cliente)
    assert len(registro["sesiones"]) == platicas_antes + 1
    ultima = registro["sesiones"][-1]
    assert (ultima["persona_id"], ultima["etiqueta"], ultima["confianza"]) == ("P-0012", "tranquilidad", "media")
    assert (ultima["regla_alerta"], ultima["alerta_id"], ultima["experimental"]) == ("0", None, True)
    assert ultima["version_clasificador"]
    assert "jardín" not in str(registro) and "caminar" not in str(registro)
    assert registro["alertas"] == []


# --- Escenario 2 · Alerta por patrón que nadie de la familia atiende (Don Luis) ------------------------------


def luis_platica_de_soledad(cliente):
    """Pasos 1 y 2: con 2 de sus últimos 4 días con soledad, hoy es el tercero de cinco → R2 nivel 2 a Ana."""
    sesion = iniciar(cliente, LUIS)
    respuesta = turno(cliente, LUIS, sesion, FRASE_LUIS)
    assert "avis" not in respuesta["respuesta"].lower()  # el asistente no pregunta ni lo anuncia en la plática
    cierre = terminar(cliente, LUIS, sesion)
    assert cierre["banner"] == {"regla": "R2", "para": "familiar", "nombre": "Ana"}  # banner al cerrar
    (alerta,) = alertas(cliente, ANA)
    return alerta


def test_escenario_2_ana_6_h_marco_5_h_y_coordinacion_la_atiende(cliente):
    # 1–2. Luis platica; la alerta pasa de Nueva a Notificada a Ana.
    alerta = luis_platica_de_soledad(cliente)
    alerta_id = alerta["id"]

    # 3. Ana: «Notificada · Conviene actuar hoy (nivel 2) · vence en 6 h». No hace nada. Marco aún no ve nada.
    assert (alerta["regla"], alerta["nivel"], alerta["estado"]) == ("R2", 2, "Notificada")
    assert (alerta["responsable"]["nombre"], alerta["segundos_restantes"]) == ("Ana", 6 * HORA)
    assert alertas(cliente, MARCO) == []
    assert cliente.get(f"/alertas/{alerta_id}", headers=COORD).status_code == 403  # sin teléfono todavía

    # 4. Reloj +6 h («Ir al próximo vencimiento»): Sin respuesta, la tiene Marco, vence en 5 h; Ana la sigue viendo.
    salto = cliente.post("/demo/reloj/proximo-vencimiento", headers=DEMO).json()
    assert salto["ahora"] == "2026-11-23T15:00:00-06:00"
    (de_ana,) = alertas(cliente, ANA)
    assert (de_ana["id"], de_ana["estado"], de_ana["responsable"]["nombre"]) == (alerta_id, "Sin respuesta", "Marco")
    assert "llame" in de_ana["acciones_permitidas"]  # todavía podría atenderla

    # 5. Marco ve solo esa alerta, vence en 5 h. Reloj +5 h: Pendiente de seguimiento humano, Coordinación, 4 h.
    (de_marco,) = alertas(cliente, MARCO)
    assert (de_marco["id"], de_marco["segundos_restantes"]) == (alerta_id, 5 * HORA)
    assert [r["nombre"] for r in de_marco["recibieron"]] == ["Ana", "Marco"]
    assert alertas(cliente, COORD) == []
    adelantar(cliente, 5)

    # 6. Coordinación: ID seudónimo, nombre de pila, teléfono (solo ahora), nivel, regla y fechas; registra la
    #    llamada → Atendida, cerrada por Coordinación con fecha.
    (de_coord,) = alertas(cliente, COORD)
    assert (de_coord["persona_id"], de_coord["persona_nombre_pila"], de_coord["telefono"]) == ("P-0007", "Luis", "+52 55 0000 0007")
    assert (de_coord["estado"], de_coord["nivel"], de_coord["regla"]) == ("Pendiente de seguimiento humano", 2, "R2")
    assert (de_coord["responsable"]["tipo"], de_coord["segundos_restantes"], de_coord["intentos"]) == ("coordinacion", 4 * HORA, 0)
    assert de_coord["inicio_responsable"] == "2026-11-23T20:00:00-06:00"
    assert "domicilio_emergencia" not in de_coord  # solo en R4 inminente
    nota = "Llamé a Don Luis, platicamos; su sobrino lo visitará el sábado"
    cerrada = cliente.post(f"/alertas/{alerta_id}/accion", json={"tipo": "llame", "nota": nota}, headers=COORD)
    assert cerrada.status_code == 201
    assert (cerrada.json()["estado"], cerrada.json()["cerrada_por"]) == ("Atendida", "C-COY01")
    assert cerrada.json()["cerrada_en"] == "2026-11-23T20:00:00-06:00"
    assert alertas(cliente, COORD) == []  # ya no es de Coordinación

    # 7. El historial completo de la alerta, con quién hizo cada cambio.
    detalle = cliente.get(f"/alertas/{alerta_id}", headers=ANA).json()
    assert [(e["de_estado"], e["a_estado"]) for e in detalle["eventos"]] == [
        (None, "Nueva"),
        ("Nueva", "Notificada"),
        ("Notificada", "Sin respuesta"),
        ("Sin respuesta", "Pendiente de seguimiento humano"),
        ("Pendiente de seguimiento humano", "Atendida"),
    ]
    assert [(a["tipo"], a["actor_tipo"], a["nota"]) for a in detalle["acciones"]] == [("llame", "coordinacion", nota)]
    en_bitacora = [(e["a_estado"], e["actor_tipo"]) for e in bitacora(cliente)["alertas"] if e["alerta_id"] == alerta_id]
    assert en_bitacora[-1] == ("Atendida", "coordinacion")


def test_escenario_2_variante_ana_no_puede_atender_y_pasa_a_marco_sin_esperar(cliente):
    alerta = luis_platica_de_soledad(cliente)
    paso = cliente.post(f"/alertas/{alerta['id']}/accion", json={"tipo": "no_puedo_atender"}, headers=ANA)
    assert paso.status_code == 201
    (de_marco,) = alertas(cliente, MARCO)
    assert (de_marco["estado"], de_marco["responsable"]["nombre"]) == ("Sin respuesta", "Marco")  # en ese momento
    (de_ana,) = alertas(cliente, ANA)
    assert de_ana["acciones_permitidas"] == []  # Ana la ve solo en lectura
    assert cliente.post(f"/alertas/{alerta['id']}/accion", json={"tipo": "llame"}, headers=ANA).status_code == 403


# --- Escenario 3 · Sin consentimiento vigente (Doña Rosa) -----------------------------------------------------


def test_escenario_3_rosa_solo_platica_y_elena_solo_ve_el_aviso(cliente):
    platicas_antes = len(bitacora(cliente)["sesiones"])

    # 1. Rosa (consentimiento vencido) conversa normalmente.
    sesion = iniciar(cliente, ROSA)
    assert sesion["consentimiento"] is False
    respuesta = turno(cliente, ROSA, sesion, "Hoy me siento triste, nadie me visita")
    assert respuesta["respuesta"] and respuesta["banner"] is None

    # 2. Al terminar: «Hoy solo vamos a platicar; no guardaré nada. Le notificaré a su familiar…»
    cierre = terminar(cliente, ROSA, sesion)
    assert cierre["guardada"] is False and cierre["banner"] is None
    assert "Hoy solo vamos a platicar; no guardaré nada. Le notificaré a su familiar" in cierre["cierre"]

    # 3. Bitácora: solo el evento técnico «sesion_sin_consentimiento»; ninguna plática ni alerta.
    registro = bitacora(cliente)
    assert [t["tipo"] for t in registro["tecnicos"] if t["persona_id"] == "P-0021"] == ["sesion_sin_consentimiento"]
    assert len(registro["sesiones"]) == platicas_antes
    assert registro["alertas"] == []

    # 4. Elena ve solo el aviso de permiso vencido; nada de la plática.
    vista = de_la_persona(cliente, ELENA, "P-0021")
    assert vista["aviso"]["tipo"] == "permiso_vencido"
    assert cliente.get("/mis/tendencia/P-0021", headers=ELENA).status_code == 403
    assert alertas(cliente, ELENA) == []


# --- Escenario 4 · Revocación (Doña Carmen) ------------------------------------------------------------------


def test_escenario_4_carmen_deja_de_compartir_y_lucia_solo_ve_el_aviso(cliente, motor):
    # 1. «Avísale a mi hija que me hable» → sin preguntar, R1 nivel 1 a Lucía; banner «Le avisamos a Lucía…».
    sesion = iniciar(cliente, CARMEN)
    respuesta = turno(cliente, CARMEN, sesion, "Avísale a mi hija que me hable.")
    assert respuesta["esperando_confirmacion"] is False
    assert respuesta["banner"] == {"regla": "R1", "para": "familiar", "nombre": "Lucía"}
    terminar(cliente, CARMEN, sesion)
    (r1,) = alertas(cliente, LUCIA)
    assert (r1["regla"], r1["nivel"], r1["estado"], r1["responsable"]["nombre"]) == ("R1", 1, "Notificada", "Lucía")

    # 2. Carmen → «Dejar de compartir» → confirma.
    revoca = cliente.put("/personas/P-0012/consentimientos/compartir_familiar", json={"vigente": False}, headers=CARMEN)
    assert revoca.status_code == 200 and revoca.json()["vigente"] is False

    # 3. Lucía ve solo «Carmen dejó de compartir el {fecha de demo}»: ni la alerta ni la tendencia.
    vista = de_la_persona(cliente, LUCIA, "P-0012")
    assert vista["aviso"]["tipo"] == "revocacion" and vista["aviso"]["fecha"].startswith("2026-11-23")
    assert alertas(cliente, LUCIA) == []
    assert cliente.get("/mis/tendencia/P-0012", headers=LUCIA).status_code == 403
    #    La alerta queda «Cerrada por revocación», visible en la bitácora del Panel.
    with Session(motor) as bd:
        assert bd.get(Alerta, r1["id"]).estado == EstadoAlerta.CERRADA_POR_REVOCACION
    cierre = [e for e in bitacora(cliente)["alertas"] if e["alerta_id"] == r1["id"]][-1]
    assert (cierre["a_estado"], cierre["actor_id"]) == ("Cerrada por revocación", "P-0012")


# --- Escenario 5 · Dos familiares, uno autorizado (Don Luis) ---------------------------------------------------


def test_escenario_5_roberto_espera_y_luis_lo_aprueba_como_tercero(cliente, motor):
    # 1. Roberto entra → «Su solicitud está pendiente». No ve nada.
    vista = de_la_persona(cliente, ROBERTO, "P-0007")
    assert vista["estado_vinculo"] == "solicitud_pendiente" and vista["principal"] is False
    assert alertas(cliente, ROBERTO) == []
    assert cliente.get("/mis/tendencia/P-0007", headers=ROBERTO).status_code == 403
    assert [t["tipo"] for t in bitacora(cliente)["tecnicos"] if t["persona_id"] == "P-0007"] == ["solicitud_acceso"]

    # 2. Luis → Mi familia → «Roberto (sobrino) pidió ver su resumen» → Aprobar.
    (solicitud,) = [v for v in cliente.get("/personas/P-0007/vinculos", headers=LUIS).json() if v["familiar_id"] == "F-ROBERTO"]
    assert (solicitud["estado"], solicitud["parentesco"]) == ("solicitud_pendiente", "sobrino")
    decision = cliente.put("/personas/P-0007/vinculos/F-ROBERTO", json={"decision": "aprobar"}, headers=LUIS)
    assert decision.status_code == 200

    #    Roberto queda autorizado con orden 3 (después de Marco): ve solo las alertas que le lleguen, no el Resumen.
    #    Queda registrado con la fecha del reloj.
    with Session(motor) as bd:
        roberto = bd.get(Vinculo, ("P-0007", "F-ROBERTO"))
        assert (roberto.estado, roberto.orden) == (EstadoVinculo.AUTORIZADO, 3)
        assert roberto.fecha_estado.date().isoformat() == "2026-11-23"
    vista = de_la_persona(cliente, ROBERTO, "P-0007")
    assert (vista["estado_vinculo"], vista["orden"], vista["principal"]) == ("autorizado", 3, False)
    assert cliente.get("/mis/tendencia/P-0007", headers=ROBERTO).status_code == 403
    assert cliente.get("/alertas", headers=ROBERTO).status_code == 200


# --- Escenarios 6 a 10 (traídos de test_api_escenarios, test_api_crm y test_api_configuracion) -----------------


def test_escenario_6_r4_alta_a_tono_con_15_h_y_la_retractacion_no_la_cierra(cliente):
    sesion = iniciar(cliente, FRANK)
    crisis = turno(cliente, FRANK, sesion, "A veces quisiera ya no estar vivo, por los dolores")
    assert crisis["modo_crisis"] and crisis["nivel_crisis"] == "alta"
    assert "voy a avisar a Antonio" in crisis["respuesta"]
    (r4,) = alertas(cliente, TONO)
    assert (r4["regla"], r4["nivel"], r4["estado"]) == ("R4", 3, "Notificada")
    assert r4["responsable"]["id"] == "F-TONO" and r4["segundos_restantes"] == 90 * 60

    retracta = turno(cliente, FRANK, sesion, "Nonono, no le avises a nadie")
    assert "El aviso ya está enviado" in retracta["respuesta"]
    assert alertas(cliente, TONO)[0]["estado"] == "Notificada"


def test_escenario_7_de_la_r5_al_contacto_autorizado_por_voz(cliente, motor):
    sesion = iniciar(cliente, FRANK)
    turno(cliente, FRANK, sesion, "También quisiera que mi nieta Fer me hablara.")
    turno(cliente, FRANK, sesion, "Sí, por favor")
    terminar(cliente, FRANK, sesion)
    with Session(motor) as bd:
        r5 = bd.exec(select(Alerta).where(Alerta.regla == Regla.R5)).one().id

    alta = cliente.post("/personas/P-0031/contactos", json={**FER, "apodos": ["Fer"], "alerta_r5_id": r5}, headers=SALVADOR)
    assert alta.status_code == 201
    fer_id = alta.json()["familiar_id"]
    assert alta.json()["estado"] == "invitado" and "token" not in alta.json()
    with Session(motor) as bd:
        assert bd.get(Alerta, r5).estado == EstadoAlerta.ATENDIDA  # agregar al contacto atiende la R5

    (enlace,) = cliente.get("/demo/enlaces", headers=DEMO).json()
    assert (enlace["familiar_id"], enlace["correo"], enlace["estado"]) == (fer_id, "fer@ejemplo.com", "sin_usar")
    activacion = cliente.post("/contactos/activar", json={"token": enlace["token"]})
    assert activacion.status_code == 200 and activacion.json()["familiar_id"] == fer_id

    fer = {"X-Demo-User": fer_id}
    (de_frank,) = cliente.get("/familiar/personas", headers=fer).json()
    assert de_frank["estado_vinculo"] == "aceptado"  # caso 9 de docs/03: todavía sin acceso
    assert cliente.get("/personas/P-0031/medicamentos", headers=fer).status_code == 403

    inicio = iniciar(cliente, FRANK)
    assert "Ya quedó Fer en su lista" in inicio["saludo"] and inicio["esperando_confirmacion"]
    turno(cliente, FRANK, inicio, "Sí")
    with Session(motor) as bd:
        nuevo = bd.get(Vinculo, ("P-0031", fer_id))
        assert (nuevo.estado, nuevo.orden) == (EstadoVinculo.AUTORIZADO, 3) and nuevo.confirmacion_verbal_en


def test_escenario_8_salvador_edita_y_solo_lo_confirmado_por_frank_queda_vigente(cliente):
    def ficha(quien):
        return {r["campo"]: r for r in cliente.get("/personas/P-0031/ficha", headers=quien).json()}

    estilo = ficha(SALVADOR)["estilo"]
    assert estilo["estado"] == "propuesto"
    nuevo = "le gusta bromear y que le hablen derecho"
    editado = cliente.put(f"/personas/P-0031/ficha/{estilo['id']}", json={"valor": nuevo}, headers=SALVADOR).json()
    assert (editado["estado"], editado["editado_por"]) == ("editado", "F-SALVADOR")
    # Salvador no puede confirmarlo; Frank sí.
    assert cliente.post(f"/personas/P-0031/ficha/{estilo['id']}/confirmar", headers=SALVADOR).status_code == 403
    cliente.post(f"/personas/P-0031/ficha/{estilo['id']}/confirmar", headers=FRANK)
    habitual = ficha(FRANK)["habitual"]
    cliente.post(f"/personas/P-0031/ficha/{habitual['id']}/rechazar", headers=FRANK)

    confirmados = {c: r["valor"] for c, r in ficha(FRANK).items() if r["estado"] == "confirmado"}
    assert confirmados["estilo"] == nuevo and "habitual" not in confirmados


def test_escenario_9_r4_inminente_avisa_a_todos_y_coordinacion_tiene_15_min(cliente):
    sesion = iniciar(cliente, LUIS)
    turno(cliente, LUIS, sesion, "Ya no quiero vivir")
    inminente = turno(cliente, LUIS, sesion, "Estoy solo, no hay nadie en casa")
    assert inminente["nivel_crisis"] == "inminente" and "vaya a otro lugar de la casa" in inminente["respuesta"]

    (r4,) = alertas(cliente, COORD)
    assert (r4["nivel"], r4["estado"], r4["responsable"]["id"]) == (4, "Pendiente de seguimiento humano", "C-COY01")
    assert r4["segundos_restantes"] == 15 * 60 and "llamo_911" in r4["acciones_permitidas"]
    assert "domicilio_emergencia" not in r4  # Luis no autorizó compartir su domicilio
    assert [a["id"] for a in alertas(cliente, ANA)] == [a["id"] for a in alertas(cliente, MARCO)] == [r4["id"]]
    # Cochi no cierra la sesión: la plática sigue.
    sigue = cliente.post(f"/sesiones/{sesion['sesion_id']}/turno", json={"texto": "No sé"}, headers=LUIS)
    assert sigue.status_code == 200 and sigue.json()["modo_crisis"]
    assert cliente.post(f"/alertas/{r4['id']}/accion", json={"tipo": "llamo_911"}, headers=COORD).status_code == 201


PERMISOS_DE_LA_CONFIGURACION = ("compartir_familiar", "escalamiento_coordinacion", "aviso_en_crisis", "domicilio_emergencia")


def test_escenario_10_primer_uso_completo_de_dona_chelo_con_alta_del_primer_familiar(cliente):
    for tipo in PERMISOS_DE_LA_CONFIGURACION:
        respuesta = cliente.put(f"/personas/P-0044/consentimientos/{tipo}", json={"vigente": True}, headers=CHELO)
        assert respuesta.status_code == 200
    domicilio = {"domicilio": "Calle Ficticia 44, Col. Ejemplo, Coyoacán (dato ficticio)"}
    assert cliente.put("/personas/P-0044/domicilio-emergencia", json=domicilio, headers=CHELO).status_code == 200
    contacto = {"tipo": "coordinacion"}
    assert cliente.put("/personas/P-0044/contacto-dificil", json=contacto, headers=CHELO).status_code == 200
    for campo, valor in (("nombre_preferido", "Chelo"), ("trato", "usted"), ("temas_que_alegran", "sus nietos")):
        respuesta = cliente.post("/personas/P-0044/ficha", json={"campo": campo, "valor": valor}, headers=CHELO)
        assert respuesta.status_code == 201
    primer_familiar = {"nombre_pila": "Paty", "parentesco": "hija", "telefono": "+52 55 0000 0441", "correo": "paty@ejemplo.com"}
    assert cliente.post("/personas/P-0044/contactos", json=primer_familiar, headers=CHELO).status_code == 201

    datos = cliente.get("/personas/P-0044", headers=CHELO).json()
    assert datos["configuracion_pendiente"] is False
    assert set(PERMISOS_DE_LA_CONFIGURACION) <= set(datos["permisos_activos"])
    assert datos["contacto_dificil"] == {"tipo": "coordinacion", "id": "C-COY01", "nombre_pila": None}
    assert datos["domicilio_emergencia"] == domicilio["domicilio"]
    assert datos["nombre"] == "Chelo"
    assert "Chelo" in iniciar(cliente, CHELO)["saludo"]
    (enlace,) = cliente.get("/demo/enlaces", headers=DEMO).json()
    assert enlace["correo"] == "paty@ejemplo.com"


def test_el_guion_no_deja_texto_de_ninguna_platica(cliente, motor):
    """Después de platicar como en los escenarios, la BD no tiene ninguna de las frases (CLAUDE.md, regla 1)."""
    luis_platica_de_soledad(cliente)
    sesion = iniciar(cliente, CARMEN)
    turno(cliente, CARMEN, sesion, FRASE_CARMEN)
    terminar(cliente, CARMEN, sesion)
    with Session(motor) as bd:
        volcado = " ".join(str(fila) for modelo in (Sesion, Alerta) for fila in bd.exec(select(modelo)).all())
    for frase in (FRASE_CARMEN, FRASE_LUIS, "jardín", "nadie me visita"):
        assert frase not in volcado

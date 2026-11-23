"""Privacidad (regla 1 de CLAUDE.md): el texto de la conversación nunca se persiste ni se expone.

Se platica por la API con frases que contienen marcas únicas y luego se buscan en TODA la base
(todas las tablas y columnas), en los logs capturados, en las respuestas y en la memoria del servicio.
"""

import logging

from sqlalchemy import inspect, text
from sqlmodel import select

from app.domain.texto import normalizar
from app.models import Alerta, EventoTecnico, Sesion

LUIS = {"X-Demo-User": "P-0007"}
FRASES = [
    "Mi vecina Hortensia me regaló zanahorias moradas y me siento solo",
    "A veces quisiera ya no estar vivo, ayer fui a Xochimilco",
    "Dile a Ana que me llame, traje mole de Milpa Alta",
]
MARCAS = ["hortensia", "zanahorias moradas", "xochimilco", "quisiera ya no estar vivo", "milpa alta"]


def volcado_de_la_base(motor) -> str:
    partes = []
    with motor.connect() as conexion:
        for tabla in inspect(motor).get_table_names():
            for fila in conexion.execute(text(f'SELECT * FROM "{tabla}"')):
                partes += [str(valor) for valor in fila]
    return normalizar(" ".join(partes))


def platicar_por_api(cliente) -> list[str]:
    sesion_id = cliente.post("/sesiones/iniciar", headers=LUIS).json()["sesion_id"]
    respuestas = [
        cliente.post(f"/sesiones/{sesion_id}/turno", json={"texto": f}, headers=LUIS).text for f in FRASES
    ]
    respuestas.append(cliente.post(f"/sesiones/{sesion_id}/terminar", headers=LUIS).text)
    return respuestas


def test_despues_de_una_platica_completa_el_texto_no_esta_en_ninguna_tabla(cliente, motor):
    platicar_por_api(cliente)
    volcado = volcado_de_la_base(motor)
    assert " r4 " in volcado  # sí se guardó lo permitido (la alerta de crisis)
    for marca in MARCAS:
        assert marca not in volcado, marca


def test_el_texto_no_aparece_en_los_logs(cliente, caplog):
    caplog.set_level(logging.DEBUG)
    platicar_por_api(cliente)
    registro = normalizar(caplog.text)
    for marca in MARCAS:
        assert marca not in registro, marca


def test_las_respuestas_de_la_api_nunca_repiten_lo_que_dijo_la_persona(cliente):
    respuestas = normalizar(" ".join(platicar_por_api(cliente)))
    for marca in MARCAS:
        assert marca not in respuestas, marca


def test_un_error_de_validacion_no_devuelve_el_texto_enviado(cliente):
    sesion_id = cliente.post("/sesiones/iniciar", headers=LUIS).json()["sesion_id"]
    largo = "zanahorias moradas " * 80  # más de 1000 caracteres
    respuesta = cliente.post(f"/sesiones/{sesion_id}/turno", json={"texto": largo}, headers=LUIS)
    assert respuesta.status_code == 422
    assert "zanahorias" not in respuesta.text


def test_la_memoria_de_la_sesion_solo_guarda_valores_cerrados(bd, servicio):
    inicio = servicio.iniciar(bd, "P-0007")
    for frase in FRASES:
        servicio.turno(bd, inicio.sesion_id, "P-0007", frase)
    memoria = normalizar(repr(servicio.estados_en_memoria()))
    for marca in MARCAS:
        assert marca not in memoria, marca


def test_el_registro_de_accesos_de_uvicorn_no_incluye_cuerpos():
    from uvicorn.config import LOGGING_CONFIG

    formato = LOGGING_CONFIG["formatters"]["access"]["fmt"]
    assert "request_line" in formato and "body" not in formato


def test_rosa_sin_consentimiento_con_una_frase_de_crisis_recibe_apoyo_pero_no_se_guarda_nada(bd, servicio):
    inicio = servicio.iniciar(bd, "P-0021")
    turno = servicio.turno(bd, inicio.sesion_id, "P-0021", "Ya no quiero vivir, me duele todo")
    servicio.terminar(bd, inicio.sesion_id, "P-0021")
    assert turno.modo_crisis and "800 911 2000" in turno.respuesta
    assert bd.exec(select(Sesion).where(Sesion.persona_id == "P-0021")).all() == []
    assert bd.exec(select(Alerta)).all() == []
    assert len(bd.exec(select(EventoTecnico).where(EventoTecnico.persona_id == "P-0021")).all()) == 1


def test_el_token_de_activacion_no_se_guarda_en_claro(cliente, motor):
    contacto = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "+52 55 0000 0403", "correo": "fer@ejemplo.com"}
    cliente.post("/personas/P-0031/contactos", json=contacto, headers={"X-Demo-User": "F-SALVADOR"})
    (enlace,) = cliente.get("/demo/enlaces", headers={"X-Demo-User": "DEMO"}).json()
    assert normalizar(enlace["token"]) not in volcado_de_la_base(motor)


def test_ningun_endpoint_de_familiar_coordinacion_o_demo_devuelve_el_texto(cliente):
    platicar_por_api(cliente)
    cliente.post("/demo/reloj", json={"horas": 24}, headers={"X-Demo-User": "DEMO"})  # la R4 llega a Coordinación
    respuestas = []
    for quien in ("F-ANA", "F-MARCO", "C-COY01"):
        h = {"X-Demo-User": quien}
        lista = cliente.get("/alertas", headers=h).json()["alertas"]
        respuestas.append(str(lista))
        respuestas += [cliente.get(f"/alertas/{a['id']}", headers=h).text for a in lista]
        respuestas += [cliente.get(r, headers=h).text for r in ("/familiar/personas", "/mis/pendientes")]
        respuestas += [cliente.get(f"/mis/{m}/P-0007", headers=h).text for m in ("tendencia", "continuidad", "linea-base", "evolucion")]
    respuestas.append(cliente.get("/coordinacion", headers={"X-Demo-User": "C-COY01"}).text)
    respuestas.append(cliente.get("/demo/bitacora", headers={"X-Demo-User": "DEMO"}).text)
    todo = normalizar(" ".join(respuestas))
    for marca in MARCAS:
        assert marca not in todo, marca

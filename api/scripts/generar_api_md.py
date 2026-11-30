"""Genera docs/API.md: cada endpoint, el rol que lo usa y un ejemplo de respuesta real.

Recorre la demo con la semilla en una base en memoria (TestClient), en un orden que deja cada endpoint
con datos (escenario 2 completo, R1 de Frank, alta de Fer, ficha). Falla si algún endpoint de la app queda
sin documentar o si un ejemplo no responde 2xx. Uso, desde la raíz del repositorio:

    docker compose run --rm -T api python -m scripts.generar_api_md > docs/API.md
"""

import json
import sys
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app import models  # noqa: F401  (registra todas las tablas)
from app.config import APP_NAME, get_settings
from app.db import get_session
from app.domain import clock
from app.domain.clave_admin import generar_hash
from app.main import create_app
from app.seed import cargar_semilla
from app.routers import sesiones as router_sesiones
from app.routers.voz import olvidar_estado
from app.servicios import administracion, contactos
from app.servicios import voz as servicio_voz

# Rol que usa cada endpoint (docs/03). La API revisa el permiso en cada llamada con permisos.puede().
ROLES: dict[tuple[str, str], str] = {
    ("GET", "/health"): "Cualquiera (sin encabezado)",
    ("GET", "/auth/demo"): "Pantalla de entrada (sin encabezado)",
    ("GET", "/demo/usuarios"): "Panel de demo (sin encabezado)",
    ("POST", "/sesiones/iniciar"): "Persona mayor",
    ("POST", "/sesiones/{sesion_id}/turno"): "Persona mayor (solo su plática)",
    ("POST", "/sesiones/{sesion_id}/turno-voz"): "Persona mayor (solo su plática; el audio va al servicio de voz y se descarta)",
    ("POST", "/sesiones/{sesion_id}/terminar"): "Persona mayor (solo su plática)",
    ("GET", "/voz/estado"): "Cualquiera (sin encabezado): la app pregunta si hay micrófono y voz de Cochi",
    ("POST", "/voz/cochi"): "Cualquier usuario de la demo (lo que la app va a leer en voz alta)",
    ("GET", "/voz/audio/{audio_id}"): "El reproductor de la app (sin encabezado; el id es aleatorio y vence en 2 min)",
    ("GET", "/alertas"): "Familiar · Coordinación · Persona mayor (las suyas)",
    ("GET", "/alertas/{alerta_id}"): "Quien recibió la alerta · Coordinación en Pendiente · Persona mayor",
    ("POST", "/alertas/{alerta_id}/abrir"): "Familiar que la tiene asignada (Notificada → En revisión)",
    ("POST", "/alertas/{alerta_id}/accion"): "Familiar que la recibió · Coordinación en Pendiente (`llamo_911` solo en nivel 4)",
    ("GET", "/mis/pendientes"): "Familiar · Coordinación (alertas donde es responsable)",
    ("GET", "/mis/tendencia/{persona_id}"): "Familiar principal · Persona mayor (la suya)",
    ("GET", "/mis/continuidad/{persona_id}"): "Familiar principal · Persona mayor (la suya)",
    ("GET", "/mis/linea-base/{persona_id}"): "Familiar principal · Persona mayor (la suya)",
    ("GET", "/mis/evolucion/{persona_id}"): "Familiar principal · Persona mayor (la suya)",
    ("GET", "/familiar/personas"): "Familiar",
    ("GET", "/coordinacion/indicadores"): "P24 · Coordinación: atendidas en plazo, tiempo medio de cierre y alertas que le llegan, por nivel y semana; agregados, sin nombres, con un mínimo de 5 alertas",
    ("GET", "/familiar/invitaciones"): "P24 · Familiar: quién lo agregó como contacto y espera que acepte (el contacto ya existía)",
    ("POST", "/familiar/invitaciones/{persona_id}"): "P24 · Familiar: acepta o no ser contacto de esa persona (luego ella lo autoriza)",
    ("PUT", "/personas/{persona_id}/contactos/{familiar_id}/telefono"): "P24 · Familiar principal: corrige el teléfono de un contacto que aún no tiene cuenta",
    ("GET", "/personas/{persona_id}"): "Persona mayor (la propia)",
    ("PUT", "/personas/{persona_id}/pausa"): "Persona mayor",
    ("GET", "/personas/{persona_id}/consentimientos"): "Persona mayor",
    ("PUT", "/personas/{persona_id}/consentimientos/{tipo}"): "Persona mayor (nadie más cambia un consentimiento)",
    ("POST", "/personas/{persona_id}/solicitudes-contacto"): "Persona mayor (pide a su principal que agregue a alguien: R5)",
    ("DELETE", "/personas/{persona_id}/historial"): "Persona mayor (borra las señales de sus pláticas)",
    ("PUT", "/personas/{persona_id}/contacto-dificil"): "Persona mayor (familiar autorizado, o Coordinación con su aviso vigente)",
    ("PUT", "/personas/{persona_id}/domicilio-emergencia"): "Persona mayor (con el permiso `domicilio_emergencia` vigente)",
    ("POST", "/personas/{persona_id}/ficha"): "Persona mayor (queda `confirmado`; cualquiera de los 8 campos) · Familiar principal (queda `propuesto`, P20)",
    ("GET", "/personas/{persona_id}/vinculos"): "Persona mayor (con el teléfono de sus familiares autorizados, P22) · Familiar principal (Contactos, sin teléfonos)",
    ("POST", "/personas/{persona_id}/pedir-llamada"): "Persona mayor: «Pedir a {nombre} que me llame» (R1 nivel 1, solo a un familiar autorizado, P22)",
    ("PUT", "/personas/{persona_id}/vinculos/{familiar_id}"): "Persona mayor",
    ("POST", "/personas/{persona_id}/solicitudes"): "Familiar sin vínculo (o con vínculo revocado)",
    ("POST", "/personas/{persona_id}/contactos"): "Familiar principal · Persona mayor sin ningún familiar (caso C)",
    ("GET", "/personas/{persona_id}/medicamentos"): "Persona mayor · Familiar principal con el permiso `medicamentos`",
    ("POST", "/personas/{persona_id}/medicamentos/{medicamento_id}/tomas"): "Persona mayor",
    ("POST", "/personas/{persona_id}/apoyo-humano"): "Familiar principal (con alerta abierta y permiso de escalamiento; solo la recibe Coordinación)",
    ("GET", "/personas/{persona_id}/senales"): "Persona mayor",
    ("PUT", "/personas/{persona_id}/senales/{sesion_id}/no-era-asi"): "Persona mayor",
    ("GET", "/personas/{persona_id}/ficha"): "Persona mayor · Familiar principal",
    ("PUT", "/personas/{persona_id}/ficha/{rasgo_id}"): "Familiar principal (queda `editado`)",
    ("POST", "/personas/{persona_id}/ficha/{rasgo_id}/{decision}"): "Persona mayor (`confirmar` o `rechazar`) · Familiar principal (`descartar` lo propuesto)",
    ("DELETE", "/personas/{persona_id}/ficha/{rasgo_id}"): "Persona mayor",
    ("POST", "/contactos/activar"): "Contacto nuevo (sin encabezado, con el token del correo simulado)",
    ("GET", "/demo/reloj"): "Panel de demo",
    ("POST", "/demo/reloj"): "Panel de demo",
    ("POST", "/demo/reloj/proximo-vencimiento"): "Panel de demo",
    ("GET", "/demo/bitacora"): "Panel de demo",
    ("GET", "/demo/enlaces"): "Panel de demo",
    ("GET", "/coordinacion"): "Coordinación (su horario de cobertura con el reloj simulado)",
    ("POST", "/demo/reset"): "Panel de demo",
    ("POST", "/personas/{persona_id}/medicamentos"): "La persona (queda activo) o su familiar principal con el permiso de recordatorios (queda propuesto)",
    ("PUT", "/personas/{persona_id}/medicamentos/{medicamento_id}"): "La persona: cambia la hora",
    ("DELETE", "/personas/{persona_id}/medicamentos/{medicamento_id}"): "La persona: lo quita (sus tomas pasadas se conservan)",
    ("POST", "/personas/{persona_id}/medicamentos/{medicamento_id}/confirmar"): "La persona: confirma lo que propuso su familiar principal",
    ("POST", "/personas/{persona_id}/medicamentos/{medicamento_id}/rechazar"): "La persona: rechaza lo que propuso su familiar principal",
    ("GET", "/mis/senales/{persona_id}"): "Familiar principal o la propia persona (panel: señal de cada día, 14 o 28 días)",
    ("GET", "/mis/continuidad-semanal/{persona_id}"): "Familiar principal o la propia persona (panel: días con plática por semana)",
    ("GET", "/mis/eventos/{persona_id}"): "Solo el familiar principal (sin texto de pláticas ni notas)",
    ("POST", "/admin/entrar"): "Administración (sin encabezado, con la contraseña; cada 3 fallos: 5 min, luego 10 min, luego 1 h)",
    ("POST", "/admin/salir"): "Administración (cierra su sesión)",
    ("GET", "/admin"): "Administración: servicios, interruptores, usuarios, uso de la IA y parámetros (solo números)",
    ("PUT", "/admin/interruptores/{clave}"): "Administración: IA para todos desde la siguiente plática",
    ("POST", "/admin/probar-ia"): "Administración: una llamada mínima a Claude (cuenta para el tope)",
}

# En este orden aparecen en el documento.
SECCIONES = {
    "/health": "Sistema y entrada",
    "/auth": "Sistema y entrada",
    "/sesiones": "Conversación con Cochi",
    "/voz": "Conversación con Cochi",
    "/personas": "Persona mayor y su red",
    "/contactos": "Persona mayor y su red",
    "/familiar": "Familiar",
    "/alertas": "Alertas",
    "/coordinacion": "Coordinación",
    "/mis": "MIS (se calcula, no se guarda)",
    "/demo": "Panel de demo (simulado)",
    "/admin": "Administración",
}
# El recorrido no necesita el servicio de voz (ni la GPU): la transcripción del ejemplo es simulada.
FRASE_POR_VOZ = "Dile al Chava que me llame en estos días."
AUDIO_DE_EJEMPLO = (b"<grabacion de ejemplo>", "audio/webm")
OCULTOS = {
    "audio_id": "<id temporal del audio>",
    "audio": "/voz/audio/<id temporal del audio>",
    "sesion_id": "<id temporal de la plática>", "token": "<token>", "enlace": "/contactos/activar?token=<token>",
    "sesion": "<token de la sesión de administración>", "codigo": "<código de invitación o de recuperación>",
    "pin_cambiado_en": "<fecha y hora real>", "pin": "<PIN de 8 dígitos>", "credencial": "<PIN o contraseña>"}
ADMIN = "ADMIN"  # en el recorrido, «quien» para las llamadas con la sesión de administración
CLAVE_DE_EJEMPLO = "clave-de-ejemplo"  # solo para este recorrido; la real vive como hash en api/.env
MAX_LISTA = 3


@dataclass
class Ejemplo:
    metodo: str
    plantilla: str
    ruta: str
    quien: str | None
    cuerpo: dict[str, Any] | None
    audio: str | None  # tipo del audio cuando el cuerpo es una grabación
    estado: int
    respuesta: Any


class Recorrido:
    def __init__(self, cliente: TestClient) -> None:
        self.cliente = cliente
        self.ejemplos: dict[tuple[str, str], Ejemplo] = {}
        self.token_admin = ""

    def __call__(
        self, metodo: str, plantilla: str, quien: str | None = None, cuerpo: dict | None = None,
        audio: tuple[bytes, str] | None = None, **valores,
    ) -> Any:
        ruta = plantilla.format(**valores)
        # La ruta que se muestra no lleva el id temporal de la plática (cambia en cada corrida).
        visible = plantilla.format(**{k: OCULTOS[k] if k in OCULTOS and isinstance(v, str) else v for k, v in valores.items()})
        encabezados = self.encabezados(quien)
        if audio is not None:
            encabezados["Content-Type"] = audio[1]
            respuesta = self.cliente.request(metodo, ruta, headers=encabezados, content=audio[0])
        else:
            respuesta = self.cliente.request(metodo, ruta, headers=encabezados, json=cuerpo)
        if not 200 <= respuesta.status_code < 300:
            sys.exit(f"{metodo} {ruta} como {quien}: {respuesta.status_code} {respuesta.text}")
        if not respuesta.content:
            datos = None
        elif respuesta.headers.get("content-type", "").startswith("application/json"):
            datos = respuesta.json()
        else:  # p. ej. la voz de Cochi en MP3: solo se documenta qué llega
            datos = f"<{respuesta.headers['content-type']}, {len(respuesta.content)} bytes>"
        self.ejemplos.setdefault(
            (metodo, plantilla),
            Ejemplo(metodo, plantilla, visible, quien, cuerpo, audio[1] if audio else None, respuesta.status_code, datos),
        )
        return datos

    def encabezados(self, quien: str | None) -> dict[str, str]:
        if quien == ADMIN:
            return {"X-Admin-Token": self.token_admin}
        return {"X-Demo-User": quien} if quien else {}


class RecorridoReal(Recorrido):
    """Modo real (P21): cada usuario con su sesión (`Authorization: Bearer`)."""

    def __init__(self, cliente: TestClient) -> None:
        super().__init__(cliente)
        self.tokens: dict[str, str] = {}
        self.buzon: list[tuple[str, str, str]] = []

    def encabezados(self, quien: str | None) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.tokens[quien]}"} if quien else {}


def recorrer_modo_real(r: RecorridoReal) -> None:
    """Lucía registra a Carmen; Carmen entra, acepta el aviso y la autoriza; Lucía agrega a Fer y le cambia el PIN a
    Carmen; Fer entra con su código; Lucía registra y borra su teléfono para avisos; Carmen pone un PIN nuevo con el
    código del correo (P23); Rosa se registra sola; Carmen cierra sesión. Todo ficticio."""
    aviso = r("GET", "/cuentas/aviso")["version"]
    carmen = {"nombre": "Carmen", "telefono": "5500000012", "pin": "27053194"}
    lucia = r("POST", "/cuentas/registro/cuidador", None, {
        "nombre": "Lucía", "telefono": "5500000101", "correo": "lucia@ejemplo.com", "contrasena": "<contraseña>",
        "parentesco": "hija", "persona": carmen, "aviso_version": aviso})
    r.tokens["F-LUCIA"], persona_id = lucia["token"], lucia["persona_id"]
    entrada = r("POST", "/cuentas/entrar", None, {"identificador": "5500000012", "credencial": "27053194"})
    r.tokens[persona_id] = entrada["token"]
    r("GET", "/cuentas/yo", persona_id)
    r("POST", "/cuentas/aviso", persona_id, {"version": aviso})
    r.cliente.put(f"/personas/{persona_id}/consentimientos/compartir_familiar", json={"vigente": True}, headers=r.encabezados(persona_id))
    sesion = r.cliente.post("/sesiones/iniciar", headers=r.encabezados(persona_id)).json()["sesion_id"]
    r.cliente.post(f"/sesiones/{sesion}/turno", json={"texto": "Sí"}, headers=r.encabezados(persona_id))  # autoriza a Lucía
    r.cliente.post(f"/sesiones/{sesion}/terminar", headers=r.encabezados(persona_id))
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    codigo = r.cliente.post(f"/personas/{persona_id}/contactos", json=fer, headers=r.encabezados("F-LUCIA")).json()["codigo"]
    r("POST", "/cuentas/invitacion", None, {"codigo": codigo, "contrasena": "<contraseña>", "aviso_version": aviso})
    r("PUT", "/personas/{persona_id}/pin", "F-LUCIA", {"pin": "58203716"}, persona_id=persona_id)
    # P23: Lucía registra su teléfono para avisos push y lo borra; Carmen pide un código y pone un PIN nuevo.
    r("PUT", "/cuentas/aparato", "F-LUCIA", {"token": "token-de-firebase-ficticio:APA91b-ejemplo"})
    r("DELETE", "/cuentas/aparato", "F-LUCIA")
    r("PUT", "/cuentas/telefono", "F-LUCIA", {"telefono": "5500000199"})  # P24
    r("POST", "/cuentas/recuperar", None, {"telefono": "5500000012"})
    codigo_correo = next(l.strip() for l in r.buzon[-1][2].splitlines() if l.strip().replace(" ", "").isdigit())
    # S1 (cierre de P23): poner un PIN nuevo cierra las sesiones de antes; Carmen sigue con la que le da este paso.
    r.tokens[persona_id] = r("POST", "/cuentas/recuperar/pin", None, {"telefono": "5500000012", "codigo": codigo_correo, "pin": "73920481"})["token"]
    r("POST", "/cuentas/registro/persona", None, {"nombre": "Rosa", "telefono": "5500000021", "pin": "40718263", "aviso_version": aviso})
    r("POST", "/cuentas/salir", persona_id)


ROLES_MODO_REAL = {
    ("GET", "/cuentas/aviso"): "Cualquiera (sin sesión): la versión vigente del aviso de privacidad",
    ("POST", "/cuentas/registro/persona"): "La persona mayor, al registrarse sola (acepta el aviso al registrarse)",
    ("POST", "/cuentas/registro/cuidador"): "Un familiar o cuidador: su cuenta y la de la persona; no ve nada hasta que ella lo autoriza",
    ("POST", "/cuentas/entrar"): "Persona mayor (teléfono y PIN) · familiares y Coordinación (correo y contraseña); 3 fallos: 5 min, 10 min, 1 h",
    ("POST", "/cuentas/invitacion"): "Un familiar agregado, con su código de invitación (un solo uso, 72 h)",
    ("GET", "/cuentas/yo"): "Cualquiera con sesión, aunque no haya aceptado el aviso",
    ("POST", "/cuentas/aviso"): "Persona mayor o familiar: acepta la versión vigente del aviso",
    ("POST", "/cuentas/salir"): "Cualquiera con sesión: «Cerrar sesión»",
    ("PUT", "/personas/{persona_id}/pin"): "Solo el familiar principal; cierra las sesiones de la persona y Cochi se lo dice en su siguiente plática",
    ("PUT", "/cuentas/aparato"): "P23 · Familiar o Coordinación: su teléfono para avisos push (la persona mayor no: 403); se borra al salir",
    ("PUT", "/cuentas/telefono"): "P24 · Familiar: cambia su propio teléfono de contacto; queda registrado sin los números (la persona mayor no: 403)",
    ("DELETE", "/cuentas/aparato"): "P23 · Familiar o Coordinación: deja de recibir avisos push en este teléfono",
    ("POST", "/cuentas/recuperar"): "P23 · «Olvidé mi PIN» (sin sesión): manda un código al correo ligado; responde igual exista o no la cuenta",
    ("POST", "/cuentas/recuperar/pin"): "P23 · Con el código del correo (un solo uso, 30 min, 3 intentos): PIN nuevo, cierra las sesiones de antes y entra",
}


def documento_modo_real(ejemplos: dict[tuple[str, str], Ejemplo]) -> str:
    lineas = [
        "",
        "## Modo real (P21 y P23)",
        "",
        "> Estas rutas existen solo con `MODO=real` (`docs/01` §9). En ese modo no hay `/auth/demo`, `/demo/*` ni",
        "> `X-Demo-User`: cada llamada lleva `Authorization: Bearer <token>` de la sesión. Sin sesión: 401; sin el aviso",
        "> vigente aceptado: 403 con `motivo: aviso_pendiente` (salvo `/cuentas/yo`, `/cuentas/aviso` y `/cuentas/salir`).",
        "> Los errores llevan un `motivo` cerrado (`pin_formato`, `pin_facil`, `telefono`, `correo_en_uso`, `credencial`,",
        "> `espera`, `codigo`…) y nunca regresan el PIN ni la contraseña. Los ejemplos son de un recorrido con datos",
        "> ficticios; los tokens y los códigos se ocultan. En el recorrido el correo es falso: no sale nada.",
        "",
        "| Método | Ruta | Quién la usa |",
        "|---|---|---|",
    ]
    lineas += [f"| `{m}` | `{p}` | {quien} |" for (m, p), quien in ROLES_MODO_REAL.items()]
    for (metodo, plantilla), quien in ROLES_MODO_REAL.items():
        ejemplo = ejemplos[(metodo, plantilla)]
        encabezado = f"Authorization: Bearer <token de {ejemplo.quien}>" if ejemplo.quien else "(sin encabezado)"
        lineas += ["", f"### `{metodo} {plantilla}`", "", f"**Quién la usa:** {quien}", "",
                   f"Ejemplo: `{metodo} {ejemplo.ruta}` · `{encabezado}`"]
        if ejemplo.cuerpo is not None:
            lineas += ["", "Cuerpo:", "", bloque_json(ejemplo.cuerpo)]
        lineas += ["", f"Respuesta `{ejemplo.estado}`:" if ejemplo.respuesta is not None else f"Respuesta `{ejemplo.estado}` sin cuerpo."]
        if ejemplo.respuesta is not None:
            lineas += ["", bloque_json(ejemplo.respuesta)]
    return "\n".join(lineas) + "\n"


def generar_modo_real() -> str:
    """Un segundo recorrido, con MODO=real y una base vacía (solo Coordinación). Restituye el modo y el reloj."""
    from app.servicios import correo, envios, push
    from app.servicios import cuentas as servicio_cuentas

    class BuzonDelRecorrido:  # P23: el código de «Olvidé mi PIN» se lee aquí; no sale ningún correo
        acepta_ficticios = True

        def __init__(self) -> None:
            self.enviados: list[tuple[str, str, str]] = []

        def enviar(self, para: str, asunto: str, cuerpo: str) -> None:
            self.enviados.append((para, asunto, cuerpo))

    motor = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(motor)
    ajustes = get_settings()
    modo_original = ajustes.modo
    ajustes.modo = "real"
    servicio_cuentas.reiniciar()
    buzon, sincrono_original = BuzonDelRecorrido(), envios.sincrono
    correo.usar(buzon)
    push.usar(None)  # ni un aviso push real, aunque api/.env tenga Firebase
    envios.sincrono = True
    try:
        with Session(motor) as bd:
            servicio_cuentas.crear_coordinacion(
                bd, coordinador_id="C-COY01", nombre="Coordinación Coyoacán", horario="lun-vie 09:00-18:00",
                correo="coordinacion@ejemplo.com", contrasena="<contraseña de ejemplo>", ahora=clock.ahora_real())
        app = create_app()

        def sesion_en_memoria():
            with Session(motor) as bd:
                yield bd

        app.dependency_overrides[get_session] = sesion_en_memoria
        recorrido = RecorridoReal(TestClient(app))
        recorrido.buzon = buzon.enviados
        with IdsDeEjemplo():
            recorrer_modo_real(recorrido)
        faltan = [r for r in rutas_de(app) if r[0] and r in ROLES_MODO_REAL and r not in recorrido.ejemplos]
        nuevas = [r for r in rutas_de(app) if r[1].startswith("/cuentas") or r[1].endswith("/pin")]
        if faltan or any(r not in ROLES_MODO_REAL for r in nuevas):
            sys.exit(f"Rutas del modo real sin ejemplo o sin rol: {faltan or nuevas}")
        return documento_modo_real(recorrido.ejemplos)
    finally:
        ajustes.modo = modo_original
        clock.usar_hora_simulada()
        servicio_cuentas.reiniciar()
        correo.usar(correo.SIN_CARGAR)
        push.usar(push.SIN_CARGAR)
        envios.sincrono = sincrono_original


def recorrer(r: Recorrido) -> None:
    r("GET", "/health")
    r("GET", "/auth/demo")
    r("GET", "/demo/usuarios")

    # Escenario 2: Luis platica de soledad (R2 nivel 2) y nadie de la familia atiende.
    sesion = r("POST", "/sesiones/iniciar", "P-0007")["sesion_id"]
    r("POST", "/sesiones/{sesion_id}/turno", "P-0007", {"texto": "Me siento solo, nadie me visita."}, sesion_id=sesion)
    r("POST", "/sesiones/{sesion_id}/terminar", "P-0007", sesion_id=sesion)
    alerta = r("GET", "/alertas", "F-ANA")["alertas"][0]["id"]
    r("POST", "/alertas/{alerta_id}/abrir", "F-ANA", alerta_id=alerta)
    r("GET", "/alertas/{alerta_id}", "F-ANA", alerta_id=alerta)
    r("GET", "/mis/pendientes", "F-ANA")
    r("POST", "/demo/reloj", "DEMO", {"horas": 6})  # Ana → Marco
    r("POST", "/demo/reloj/proximo-vencimiento", "DEMO")  # Marco → Coordinación
    r("GET", "/demo/reloj", "DEMO")
    r("GET", "/alertas", "C-COY01")
    r("GET", "/coordinacion", "C-COY01")  # lunes 20:00: fuera de horario
    r("GET", "/coordinacion/indicadores", "C-COY01")  # P24, pieza 4
    nota = "Llamé a Don Luis; está bien y su hija lo visita el sábado."
    r("POST", "/alertas/{alerta_id}/accion", "C-COY01", {"tipo": "llame", "nota": nota}, alerta_id=alerta)
    r("GET", "/demo/bitacora", "DEMO")

    # Vista del familiar y MIS (Lucía y Carmen).
    r("GET", "/familiar/personas", "F-LUCIA")
    for vista in ("tendencia", "continuidad", "linea-base", "evolucion"):
        r("GET", f"/mis/{vista}/{{persona_id}}", "F-LUCIA", persona_id="P-0012")
    r("GET", "/personas/{persona_id}/medicamentos", "F-LUCIA", persona_id="P-0012")

    # La persona mayor en Ajustes (Carmen y Rosa).
    r("GET", "/personas/{persona_id}", "P-0012", persona_id="P-0012")
    r("GET", "/personas/{persona_id}/consentimientos", "P-0012", persona_id="P-0012")
    hasta = (clock.ahora() + timedelta(days=5)).isoformat()
    r("PUT", "/personas/{persona_id}/pausa", "P-0012", {"hasta": hasta}, persona_id="P-0012")
    medicamento = r("GET", "/personas/{persona_id}/medicamentos", "P-0012", persona_id="P-0012")["medicamentos"][0]["id"]
    r("POST", "/personas/{persona_id}/medicamentos/{medicamento_id}/tomas", "P-0012",
      persona_id="P-0012", medicamento_id=medicamento)
    # P19: medicamentos. Carmen agrega uno; Lucía propone otro y Carmen lo confirma; un tercero lo rechaza.
    propio = r("POST", "/personas/{persona_id}/medicamentos", "P-0012", {"nombre": "Vitamina D", "hora": "13:00"},
               persona_id="P-0012")["id"]
    propuesto = r("POST", "/personas/{persona_id}/medicamentos", "F-LUCIA", {"nombre": "Metformina", "hora": "14:00"},
                  persona_id="P-0012")["id"]
    r("POST", "/personas/{persona_id}/medicamentos/{medicamento_id}/confirmar", "P-0012", persona_id="P-0012",
      medicamento_id=propuesto)
    otro = r("POST", "/personas/{persona_id}/medicamentos", "F-LUCIA", {"nombre": "Omeprazol", "hora": "07:00"},
             persona_id="P-0012")["id"]
    r("POST", "/personas/{persona_id}/medicamentos/{medicamento_id}/rechazar", "P-0012", persona_id="P-0012",
      medicamento_id=otro)
    r("PUT", "/personas/{persona_id}/medicamentos/{medicamento_id}", "P-0012", {"hora": "13:30"}, persona_id="P-0012",
      medicamento_id=propio)
    r("DELETE", "/personas/{persona_id}/medicamentos/{medicamento_id}", "P-0012", persona_id="P-0012",
      medicamento_id=propio)
    # P19: el panel del familiar.
    r("GET", "/mis/senales/{persona_id}", "F-LUCIA", persona_id="P-0012")
    r("GET", "/mis/continuidad-semanal/{persona_id}", "F-LUCIA", persona_id="P-0012")
    r("GET", "/mis/eventos/{persona_id}", "F-LUCIA", persona_id="P-0012")
    senal = r("GET", "/personas/{persona_id}/senales", "P-0012", persona_id="P-0012")[0]["sesion_id"]
    r("PUT", "/personas/{persona_id}/senales/{sesion_id}/no-era-asi", "P-0012", persona_id="P-0012", sesion_id=senal)
    r("PUT", "/personas/{persona_id}/consentimientos/{tipo}", "P-0021", {"vigente": True},
      persona_id="P-0021", tipo="compartir_familiar")

    # Escenario 10: primer uso de Doña Chelo con Cochi (configuración inicial, D13).
    r("GET", "/personas/{persona_id}", "P-0044", persona_id="P-0044")
    r("PUT", "/personas/{persona_id}/consentimientos/{tipo}", "P-0044", {"vigente": False},
      persona_id="P-0044", tipo="ubicacion")
    for tipo in ("compartir_familiar", "escalamiento_coordinacion", "aviso_en_crisis", "domicilio_emergencia"):
        r("PUT", "/personas/{persona_id}/consentimientos/{tipo}", "P-0044", {"vigente": True}, persona_id="P-0044", tipo=tipo)
    r("PUT", "/personas/{persona_id}/contacto-dificil", "P-0044", {"tipo": "coordinacion"}, persona_id="P-0044")
    r("PUT", "/personas/{persona_id}/domicilio-emergencia", "P-0044",
      {"domicilio": "Calle Ficticia 44, Col. Ejemplo, Coyoacán (dato ficticio)"}, persona_id="P-0044")
    r("POST", "/personas/{persona_id}/ficha", "P-0044", {"campo": "nombre_preferido", "valor": "Chelo"}, persona_id="P-0044")

    # Escenario 5: Luis aprueba a Roberto; otro familiar pide acceso.
    r("GET", "/personas/{persona_id}/vinculos", "P-0007", persona_id="P-0007")
    r("PUT", "/personas/{persona_id}/vinculos/{familiar_id}", "P-0007", {"decision": "aprobar"},
      persona_id="P-0007", familiar_id="F-ROBERTO")
    r("POST", "/personas/{persona_id}/solicitudes", "F-ELENA", {"parentesco": "sobrina"}, persona_id="P-0012")

    # Escenario 7: R1 de Frank a Salvador (dicha por voz), apoyo humano y alta de Fer.
    sesion = r("POST", "/sesiones/iniciar", "P-0031")["sesion_id"]
    r("POST", "/sesiones/{sesion_id}/turno-voz", "P-0031", audio=AUDIO_DE_EJEMPLO, sesion_id=sesion)
    # La voz de Cochi (P15 paso E): la app pregunta qué hay, pide el audio y lo reproduce desde el enlace temporal.
    r("GET", "/voz/estado")
    ruta_audio = r(
        "POST", "/voz/cochi", "P-0031", {"texto": "Listo, Frank: le aviso a Salvador que le gustaría que le llamara.", "voz": "alex"}
    )["audio"]
    r("GET", "/voz/audio/{audio_id}", audio_id=ruta_audio.rsplit("/", 1)[1])
    r("POST", "/sesiones/{sesion_id}/terminar", "P-0031", sesion_id=sesion)
    r("POST", "/personas/{persona_id}/apoyo-humano", "F-SALVADOR", persona_id="P-0031")
    r("POST", "/personas/{persona_id}/solicitudes-contacto", "P-0031", {"nombre": "Fer"}, persona_id="P-0031")
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com", "apodos": ["Fer"]}  # P20: 10 dígitos
    fer_id = r("POST", "/personas/{persona_id}/contactos", "F-SALVADOR", fer, persona_id="P-0031")["familiar_id"]
    token = r("GET", "/demo/enlaces", "DEMO")[0]["token"]
    r("POST", "/contactos/activar", None, {"token": token})
    # P24 (contacto único): Salvador corrige el teléfono de Fer (aún sin cuenta); Chelo agrega a Lucía, que ya es contacto
    # de Carmen: solo se crea el vínculo, con el nombre que Chelo le da, y Lucía lo acepta.
    r("PUT", "/personas/{persona_id}/contactos/{familiar_id}/telefono", "F-SALVADOR", {"telefono": "5500000405"},
      persona_id="P-0031", familiar_id=fer_id)
    lucy = {"nombre_pila": "Lucy", "parentesco": "vecina", "telefono": "5500000101", "correo": "lucy@ejemplo.com"}
    r.cliente.post("/personas/P-0044/contactos", json=lucy, headers=r.encabezados("P-0044"))
    r("GET", "/familiar/invitaciones", "F-LUCIA")
    r("POST", "/familiar/invitaciones/{persona_id}", "F-LUCIA", {"acepta": True}, persona_id="P-0044")

    # Escenario 8: ficha de conversación.
    rasgos = {x["campo"]: x["id"] for x in r("GET", "/personas/{persona_id}/ficha", "F-SALVADOR", persona_id="P-0031")}
    r("PUT", "/personas/{persona_id}/ficha/{rasgo_id}", "F-SALVADOR", {"valor": "le gusta bromear y que le hablen derecho"},
      persona_id="P-0031", rasgo_id=rasgos["estilo"])
    r("POST", "/personas/{persona_id}/ficha/{rasgo_id}/{decision}", "P-0031",
      persona_id="P-0031", rasgo_id=rasgos["estilo"], decision="confirmar")
    r("DELETE", "/personas/{persona_id}/ficha/{rasgo_id}", "P-0031", persona_id="P-0031", rasgo_id=rasgos["habitual"])

    # P22: desde Mi familia, Carmen le pide a Lucía que le llame (la misma R1 que pedirlo en la plática).
    r("POST", "/personas/{persona_id}/pedir-llamada", "P-0012", {"familiar_id": "F-LUCIA"}, persona_id="P-0012")
    r("DELETE", "/personas/{persona_id}/historial", "P-0012", persona_id="P-0012")

    # Administración (P18): entra con la contraseña, revisa, apaga la IA para la siguiente plática y sale.
    r.token_admin = r("POST", "/admin/entrar", None, {"clave": CLAVE_DE_EJEMPLO})["sesion"]
    r("GET", "/admin", ADMIN)
    r("PUT", "/admin/interruptores/{clave}", ADMIN, {"valor": False}, clave="cochi_ia")
    r("POST", "/admin/probar-ia", ADMIN)
    r("POST", "/admin/salir", ADMIN)
    r("POST", "/demo/reset", "DEMO")


def ocultar(valor: Any) -> Any:
    """Quita lo que cambia en cada corrida (id de plática, token) y recorta las listas largas de registros."""
    if isinstance(valor, dict):
        return {k: OCULTOS[k] if k in OCULTOS and isinstance(v, str) else ocultar(v) for k, v in valor.items()}
    if isinstance(valor, list):
        largo = MAX_LISTA if valor and isinstance(valor[0], dict) else len(valor)
        recortada = [ocultar(v) for v in valor[:largo]]
        if len(valor) > largo:
            recortada.append(f"… {len(valor) - MAX_LISTA} más")
        return recortada
    return valor


def bloque_json(valor: Any) -> str:
    return "```json\n" + json.dumps(ocultar(valor), ensure_ascii=False, indent=2) + "\n```"


def seccion_de(plantilla: str) -> str:
    return next(nombre for prefijo, nombre in SECCIONES.items() if plantilla.startswith(prefijo))


def documento(rutas: list[tuple[str, str]], ejemplos: dict[tuple[str, str], Ejemplo]) -> str:
    lineas = [
        f"# API de {APP_NAME}",
        "",
        "> Generado con `docker compose run --rm -T api python -m scripts.generar_api_md > docs/API.md`.",
        "> No se edita a mano: los ejemplos son respuestas reales de la API con la semilla ficticia. El reloj",
        "> simulado empieza el lunes 23/11/2026 a las 09:00 (CDMX) y el recorrido lo adelanta como en el escenario 2.",
        "",
        "## Convenciones",
        "",
        "- **Autenticación simulada**: cada llamada lleva `X-Demo-User: <id>` con un usuario de `GET /auth/demo`.",
        "  Sin encabezado responde 401; con un permiso que no corresponde, 403 con `detail` en español.",
        "- **La API devuelve datos, no frases**: la app arma los textos con `app/src/copy/es-MX.ts`. La excepción es",
        "  la conversación, cuyas respuestas salen del guion aprobado (`conversacion_guion.json`).",
        "- **Privacidad**: el texto de un turno entra en `POST /sesiones/{id}/turno` y no sale de ahí; no se guarda ni",
        "  regresa en respuestas ni en errores (los 422 no incluyen `input`). En `POST /sesiones/{id}/turno-voz` el",
        "  audio se manda al servicio de voz y se descarta; lo que se entendió regresa solo a la persona que habló.",
        "  En este documento la transcripción del ejemplo es simulada (el recorrido no usa el servicio de voz).",
        "- **Voz de Cochi**: `POST /voz/cochi` devuelve un enlace temporal; el MP3 vive solo en la memoria de la API",
        "  y vence a los 2 minutos. El texto no se guarda ni se registra. En los ejemplos, el audio es simulado.",
        "- **Fechas** en ISO 8601 con zona de CDMX (`-06:00`). `segundos_restantes` usa el reloj simulado.",
        "- **Errores**: 403 sin permiso, 404 no existe, 409 el estado no lo permite (p. ej. transición inválida),",
        "  422 datos incompletos.",
        "- Las listas de registros de los ejemplos se recortan a 3.",
        "",
        "## Índice",
        "",
        "| Método | Ruta | Quién la usa |",
        "|---|---|---|",
    ]
    lineas += [f"| `{m}` | `{p}` | {ROLES[(m, p)]} |" for m, p in rutas]
    actual = None
    for metodo, plantilla in rutas:
        if seccion_de(plantilla) != actual:
            actual = seccion_de(plantilla)
            lineas += ["", f"## {actual}"]
        ejemplo = ejemplos[(metodo, plantilla)]
        lineas += ["", f"### `{metodo} {plantilla}`", "", f"**Quién la usa:** {ROLES[(metodo, plantilla)]}", ""]
        if ejemplo.quien == ADMIN:
            encabezado = "X-Admin-Token: <token de la sesión de administración>"
        else:
            encabezado = f"X-Demo-User: {ejemplo.quien}" if ejemplo.quien else "(sin encabezado)"
        lineas += [f"Ejemplo: `{metodo} {ejemplo.ruta}` · `{encabezado}`"]
        if ejemplo.cuerpo is not None:
            lineas += ["", "Cuerpo:", "", bloque_json(ejemplo.cuerpo)]
        if ejemplo.audio is not None:
            lineas += ["", f"Cuerpo: la grabación tal cual (`Content-Type: {ejemplo.audio}`). En el ejemplo se entendió:",
                       f"«{FRASE_POR_VOZ}»"]
        lineas += ["", f"Respuesta `{ejemplo.estado}`:" if ejemplo.respuesta is not None else f"Respuesta `{ejemplo.estado}` sin cuerpo."]
        if ejemplo.respuesta is not None:
            lineas += ["", bloque_json(ejemplo.respuesta)]
    return "\n".join(lineas) + "\n"


def rutas_de(app) -> list[tuple[str, str]]:
    """Del esquema OpenAPI: en FastAPI 0.165 los routers incluidos ya no aparecen como APIRoute en app.routes."""
    return [(metodo.upper(), ruta) for ruta, metodos in app.openapi()["paths"].items() for metodo in metodos]


@contextmanager
def voz_simulada() -> Iterator[None]:
    """Sustituye el servicio de voz durante el recorrido y lo restituye después (la prueba corre en el mismo proceso)."""
    originales = (servicio_voz.transcribir, servicio_voz.sintetizar, servicio_voz.salud, servicio_voz.diagnostico)
    servicio_voz.transcribir = lambda _audio, _tipo: servicio_voz.Transcripcion(FRASE_POR_VOZ, 2.4)
    servicio_voz.sintetizar = lambda _texto, _voz=None: servicio_voz.AudioDeCochi(b"ID3" + bytes(1021), "audio/mpeg", 2.4)
    servicio_voz.salud = lambda _espera: {"voz_a_texto": True, "voz_de_cochi": True, "voces": ["dora", "alex"]}
    servicio_voz.diagnostico = lambda _espera: {
        "responde": True, "voz_a_texto": True, "voz_de_cochi": True, "voces": ["dora", "alex"],
        "dispositivo": "cuda", "modelo_voz_a_texto": "large-v3-turbo", "motor_cochi": "kokoro",
    }
    olvidar_estado()
    try:
        yield
    finally:
        servicio_voz.transcribir, servicio_voz.sintetizar, servicio_voz.salud, servicio_voz.diagnostico = originales
        olvidar_estado()


class IdsDeEjemplo:
    """P24: los contactos nuevos tienen un id al azar; en el documento, uno fijo para que no cambie en cada corrida."""

    def __enter__(self):
        self.original, self.n = contactos.nuevo_id, 0

        def fijo(_db):
            self.n += 1
            return f"F-EJEMPLO{self.n}"

        contactos.nuevo_id = fijo

    def __exit__(self, *_):
        contactos.nuevo_id = self.original


def generar() -> str:
    motor = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SQLModel.metadata.create_all(motor)
    clock.reiniciar()
    with Session(motor) as bd:
        cargar_semilla(bd)
    app = create_app()

    def sesion_en_memoria():
        with Session(motor) as bd:
            yield bd

    app.dependency_overrides[get_session] = sesion_en_memoria
    recorrido = Recorrido(TestClient(app))
    ajustes = get_settings()
    # El recorrido nunca llama a Claude (cuesta y haría el documento distinto en cada corrida): sin clave y con la IA
    # apagada, aunque api/.env la tenga. Se restituye al terminar.
    originales = (ajustes.admin_clave_hash, ajustes.anthropic_api_key, ajustes.cochi_ia)
    ia = router_sesiones.servicio.ia
    ia_original = (ia.cochi_activa, ia.clasificador_activo, ia._cliente)
    ajustes.admin_clave_hash, ajustes.anthropic_api_key, ajustes.cochi_ia = generar_hash(CLAVE_DE_EJEMPLO), "", False
    ia.cochi_activa = ia.clasificador_activo = False
    ia._cliente = None
    administracion.reiniciar()
    try:
        with voz_simulada(), IdsDeEjemplo():
            recorrer(recorrido)
    finally:
        ajustes.admin_clave_hash, ajustes.anthropic_api_key, ajustes.cochi_ia = originales
        ia.cochi_activa, ia.clasificador_activo, ia._cliente = ia_original
        administracion.reiniciar()

    orden = list(dict.fromkeys(SECCIONES.values()))
    rutas = sorted(rutas_de(app), key=lambda r: orden.index(seccion_de(r[1])))
    faltan = [r for r in rutas if r not in recorrido.ejemplos or r not in ROLES]
    if faltan:
        sys.exit(f"Endpoints sin ejemplo o sin rol: {faltan}")
    return documento(rutas, recorrido.ejemplos) + generar_modo_real()


if __name__ == "__main__":
    sys.stdout.write(generar())

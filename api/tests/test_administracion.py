"""Administración (P18, docs/03 casos 12–14, docs/04 §3): contraseña con bloqueo, solo ese rol, interruptores para
todos desde la siguiente plática, cifras de uso en la base (solo números) y conteos. Claude falso: sin red ni costo."""

import json

import pytest
from sqlmodel import Session, func, select

from app.config import get_settings
from app.conversation.ia import ContabilidadIA, MotorIA
from app.conversation.sesiones import ServicioConversacion
from app.domain import clock
from app.domain.clave_admin import BloqueoIntentos, generar_hash, verificar
from app.domain.permisos import Accion, Actor, Recurso, Rol, puede
from app.models import AjusteSistema, ContadorDiario, Coordinador, Persona, Vinculo
from app.models.enums import EstadoVinculo
from app.routers import sesiones as router_sesiones
from app.servicios import administracion

from .api_demo import ANA, CARMEN, COORD, DEMO, ROSA
from .test_conversacion_ia import ClienteFalso
from .test_privacidad import volcado_de_la_base

CLAVE = "clave-de-prueba"
FRANK = {"X-Demo-User": "P-0031"}


@pytest.fixture(autouse=True)
def admin_limpio(monkeypatch):
    monkeypatch.setattr(get_settings(), "admin_clave_hash", generar_hash(CLAVE))
    administracion.reiniciar()
    yield
    administracion.reiniciar()


@pytest.fixture
def claude():
    return ClienteFalso()


@pytest.fixture
def api(cliente, claude, monkeypatch):
    """La API sembrada, con un Claude falso y la IA apagada por omisión (como en api/.env)."""
    motor_ia = MotorIA(cliente=claude, activa=False, contabilidad=ContabilidadIA())
    monkeypatch.setattr(router_sesiones, "servicio", ServicioConversacion(ia=motor_ia))
    return cliente


def entrar(api) -> dict[str, str]:
    r = api.post("/admin/entrar", json={"clave": CLAVE})
    assert r.status_code == 200, r.text
    return {"X-Admin-Token": r.json()["sesion"]}


def platica(api, quien, *frases):
    inicio = api.post("/sesiones/iniciar", headers=quien).json()
    for f in frases:
        assert api.post(f"/sesiones/{inicio['sesion_id']}/turno", json={"texto": f}, headers=quien).status_code == 200
    return inicio


# --- Contraseña y bloqueo (caso 14) --------------------------------------------------------------------------------


def test_el_hash_verifica_solo_la_contrasena_correcta():
    guardado = generar_hash("una-clave")
    assert guardado.startswith("scrypt:") and "una-clave" not in guardado
    assert "$" not in guardado  # Docker Compose interpreta los $ de api/.env como variables
    assert verificar("una-clave", guardado)
    assert not verificar("otra-clave", guardado)
    assert generar_hash("una-clave") != guardado  # sal nueva cada vez
    assert not verificar("una-clave", "no-es-un-hash")


def test_cada_tres_fallos_se_espera_5_luego_10_y_despues_60_minutos():
    ahora = [0.0]
    bloqueo = BloqueoIntentos(tiempo=lambda: ahora[0])
    esperas = []
    for _ in range(4):
        assert [bloqueo.fallo() for _ in range(2)] == [0, 0]
        esperas.append(bloqueo.fallo())
        assert bloqueo.espera_restante() == esperas[-1]
        ahora[0] += esperas[-1]
        assert bloqueo.espera_restante() == 0
    assert esperas == [300, 600, 3600, 3600]
    bloqueo.acierto()
    assert bloqueo.fallos == 0 and bloqueo.intentos_restantes() == 3


def test_entrar_dice_cuantos_intentos_quedan_y_luego_cuanto_esperar(api):
    respuestas = [api.post("/admin/entrar", json={"clave": "mal"}) for _ in range(3)]
    assert [r.status_code for r in respuestas] == [401, 401, 429]
    assert [r.json()["detail"].get("intentos_restantes") for r in respuestas[:2]] == [2, 1]
    assert respuestas[2].json()["detail"] == {"motivo": "espera", "intentos_restantes": 0, "espera_s": 300}
    # Mientras dura la espera, ni la contraseña correcta entra.
    correcta = api.post("/admin/entrar", json={"clave": CLAVE})
    assert correcta.status_code == 429 and correcta.json()["detail"]["motivo"] == "espera"


def test_sin_contrasena_configurada_no_se_puede_entrar(api, monkeypatch):
    monkeypatch.setattr(get_settings(), "admin_clave_hash", "")
    r = api.post("/admin/entrar", json={"clave": CLAVE})
    assert r.status_code == 503 and r.json()["detail"]["motivo"] == "sin_clave_configurada"


def test_al_salir_la_sesion_ya_no_sirve(api):
    admin = entrar(api)
    assert api.get("/admin", headers=admin).status_code == 200
    api.post("/admin/salir", headers=admin)
    r = api.get("/admin", headers=admin)
    assert r.status_code == 401 and r.json()["detail"]["motivo"] == "sesion_admin"


# --- Solo Administración (casos 12 y 13) ---------------------------------------------------------------------------


def test_matriz_de_permisos():
    r = Recurso(ctx=None, ahora=clock.ahora())
    admin = Actor("ADMIN", Rol.ADMINISTRACION)
    assert puede(admin, Accion.VER_ADMINISTRACION, r) and puede(admin, Accion.CAMBIAR_INTERRUPTOR, r)
    for rol in (Rol.PERSONA_MAYOR, Rol.FAMILIAR, Rol.COORDINACION, Rol.DEMO):
        assert not puede(Actor("X", rol), Accion.VER_ADMINISTRACION, r)
        assert not puede(Actor("X", rol), Accion.CAMBIAR_INTERRUPTOR, r)


def test_nadie_mas_ve_ni_cambia_la_administracion(api):
    assert api.get("/admin").status_code == 401
    for quien in (CARMEN, ANA, COORD, DEMO):
        assert api.get("/admin", headers=quien).status_code == 403
        assert api.put("/admin/interruptores/cochi_ia", json={"valor": True}, headers=quien).status_code == 403
        assert api.post("/admin/probar-ia", headers=quien).status_code == 403


def test_administracion_no_ve_nada_de_una_persona(api):
    admin = entrar(api)
    for ruta in ("/mis/tendencia/P-0012", "/personas/P-0012", "/personas/P-0012/ficha", "/alertas", "/coordinacion"):
        assert api.get(ruta, headers=admin).status_code == 403, ruta
    assert api.post("/sesiones/iniciar", headers=admin).status_code == 403


# --- Interruptores para todos, desde la siguiente plática ----------------------------------------------------------


def test_el_interruptor_aplica_desde_la_siguiente_platica(api, claude):
    admin = entrar(api)
    antes = api.post("/sesiones/iniciar", headers=FRANK).json()
    assert antes["ia_cochi"] is False and antes["ia_clasificador"] is False

    for clave in ("cochi_ia", "clasificador_ia"):
        r = api.put(f"/admin/interruptores/{clave}", json={"valor": True}, headers=admin)
        assert r.status_code == 200 and r.json()["vigentes"][clave] is True

    # La plática que ya estaba en curso sigue como empezó: sin IA.
    api.post(f"/sesiones/{antes['sesion_id']}/turno", json={"texto": "Hoy comí rico"}, headers=FRANK)
    assert claude.creadas == [] and claude.parseadas == []

    # La siguiente ya usa la IA, y la persona lo sabe.
    despues = platica(api, FRANK, "Hoy comí rico")
    assert despues["ia_cochi"] is True and despues["ia_clasificador"] is True
    assert claude.creadas and claude.parseadas

    api.put("/admin/interruptores/cochi_ia", json={"valor": False}, headers=admin)
    otra = api.post("/sesiones/iniciar", headers=FRANK).json()
    assert otra["ia_cochi"] is False and otra["ia_clasificador"] is True

    historial = api.get("/admin", headers=admin).json()["interruptores"]["historial"]
    assert [(h["clave"], h["valor"], h["actor_id"]) for h in historial] == [
        ("cochi_ia", False, "ADMIN"), ("clasificador_ia", True, "ADMIN"), ("cochi_ia", True, "ADMIN")
    ]


def test_un_interruptor_desconocido_no_existe(api):
    assert api.put("/admin/interruptores/otro", json={"valor": True}, headers=entrar(api)).status_code == 404


def test_sin_consentimiento_no_hay_ia_aunque_este_prendida(api, claude):
    api.put("/admin/interruptores/cochi_ia", json={"valor": True}, headers=entrar(api))
    inicio = platica(api, ROSA, "Hoy comí rico")
    assert inicio["ia_cochi"] is False and claude.creadas == []


# --- Cifras en la base (solo números) ------------------------------------------------------------------------------


def test_las_cifras_quedan_en_la_base_por_dia_real(api, claude, motor):
    admin = entrar(api)
    api.put("/admin/interruptores/cochi_ia", json={"valor": True}, headers=admin)
    api.put("/admin/interruptores/clasificador_ia", json={"valor": True}, headers=admin)
    platica(api, FRANK, "Hoy comí rico", "Fuimos al mercado")
    hoy = clock.ahora_real().date()
    with Session(motor) as s:
        filas = {(f.categoria, f.clave): f for f in s.exec(select(ContadorDiario)).all()}
    assert all(f.dia == hoy for f in filas.values())
    assert filas[("turno", "ia")].cantidad == 2
    assert filas[("llamada", "claude-sonnet-5-5")].cantidad == 2 and filas[("llamada", "claude-haiku-5-5")].cantidad == 2
    gasto = filas[("usd", "claude-sonnet-5-5")].suma + filas[("usd", "claude-haiku-5-5")].suma
    assert gasto > 0 and filas[("tokens", "entrada")].cantidad > 0 and filas[("segundos", "claude-sonnet-5-5")].cantidad == 2

    uso = api.get("/admin", headers=admin).json()["uso"]
    assert uso["dias"][-1]["dia"] == hoy.isoformat() and uso["dias"][-1]["turnos_ia"] == 2
    assert uso["gasto_total_usd"] == pytest.approx(gasto, abs=1e-4)
    assert uso["modelos"]["claude-sonnet-5-5"]["llamadas"] == 2


def test_ninguna_cifra_ni_la_pantalla_llevan_texto_de_la_platica(api, motor):
    admin = entrar(api)
    api.put("/admin/interruptores/cochi_ia", json={"valor": True}, headers=admin)
    secreto = "Mi vecina Gumersinda me regaló tamales de rajas"
    platica(api, FRANK, secreto)
    pantalla = api.get("/admin", headers=admin).text
    for palabra in ("gumersinda", "tamales", "rajas"):
        assert palabra not in volcado_de_la_base(motor)
        assert palabra not in pantalla.lower()


def test_el_tope_se_compara_con_lo_guardado_en_la_base(api, claude, motor):
    with Session(motor) as s:
        s.add(ContadorDiario(dia=clock.ahora_real().date(), categoria="usd", clave="claude-sonnet-5-5", suma=get_settings().ia_tope_usd))
        s.commit()
    api.put("/admin/interruptores/cochi_ia", json={"valor": True}, headers=entrar(api))
    inicio = platica(api, FRANK, "Hoy comí rico")
    assert inicio["ia_cochi"] is False  # la persona no ve el aviso: Cochi va a contestar el guion
    assert claude.creadas == []


def test_reiniciar_la_demo_no_borra_interruptores_ni_cifras(api, motor):
    admin = entrar(api)
    api.put("/admin/interruptores/cochi_ia", json={"valor": True}, headers=admin)
    platica(api, FRANK, "Hoy comí rico")
    assert api.post("/demo/reset", headers=DEMO).status_code == 200
    with Session(motor) as s:
        assert s.exec(select(func.count()).select_from(AjusteSistema)).one() == 1
        assert s.exec(select(func.count()).select_from(ContadorDiario)).one() > 0


def test_probar_claude_hace_una_llamada_minima_y_la_cuenta(api, claude):
    admin = entrar(api)
    r = api.post("/admin/probar-ia", headers=admin).json()
    assert r["ok"] is True and r["modelo"] == "claude-haiku-5-5"
    assert claude.creadas[-1]["max_tokens"] == 16
    assert "Responde solo" in json.dumps(claude.creadas[-1]["messages"], ensure_ascii=False)
    ia = api.get("/admin", headers=admin).json()["servicios"]["ia"]
    assert ia["ultima_respuesta"] is not None and ia["ultimo_error"] is None


# --- Conteos -------------------------------------------------------------------------------------------------------


def test_los_conteos_de_usuarios_coinciden_con_la_base(api, motor):
    usuarios = api.get("/admin", headers=entrar(api)).json()["usuarios"]
    with Session(motor) as s:
        def contar(modelo, *condiciones):
            return s.exec(select(func.count()).select_from(modelo).where(*condiciones)).one()

        autorizado = Vinculo.estado == EstadoVinculo.AUTORIZADO
        assert usuarios == {
            "personas_mayores": contar(Persona, Persona.activa),
            "familiares_principales": contar(Vinculo, autorizado, Vinculo.orden == 1),
            "demas_contactos": contar(Vinculo, autorizado, Vinculo.orden > 1),
            "contactos_sin_autorizar": contar(Vinculo, Vinculo.estado.in_(["solicitud_pendiente", "invitado", "aceptado"])),
            "coordinacion": contar(Coordinador),
        }
    assert usuarios["personas_mayores"] > 0 and usuarios["familiares_principales"] > 0


def test_la_pantalla_nunca_muestra_la_clave_ni_el_hash(api, monkeypatch):
    monkeypatch.setattr(get_settings(), "anthropic_api_key", "sk-ant-clave-de-prueba")
    texto = api.get("/admin", headers=entrar(api)).text
    assert "sk-ant" not in texto and "scrypt:" not in texto and '"clave_configurada":true' in texto.replace(" ", "")


def test_el_script_escribe_solo_el_hash_en_el_env(tmp_path, monkeypatch):
    from scripts import clave_admin

    env = tmp_path / ".env"
    env.write_text("COCHI_IA=true\nADMIN_CLAVE_HASH=viejo\n", encoding="utf-8")
    monkeypatch.setattr(clave_admin, "ENV", env)
    monkeypatch.setattr(clave_admin.getpass, "getpass", lambda _mensaje: "nueva-clave")
    clave_admin.main()
    texto = env.read_text(encoding="utf-8")
    assert "COCHI_IA=true" in texto and "viejo" not in texto and "nueva-clave" not in texto
    (linea,) = [l for l in texto.splitlines() if l.startswith("ADMIN_CLAVE_HASH=")]
    assert verificar("nueva-clave", linea.split("=", 1)[1])

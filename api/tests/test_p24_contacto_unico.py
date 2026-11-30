"""P24 paso B · Contacto único (pieza 3 de la retroalimentación docente; decisiones #73 y #74).

Cada contacto existe una sola vez, identificado por su teléfono; el parentesco, los apodos y el nombre con que lo
dio de alta cada persona viven en el vínculo. Si el teléfono ya existe, solo se crea el vínculo y el familiar lo
acepta; a quien lo agrega se le responde igual exista o no.
"""

from sqlalchemy import inspect, text
from sqlmodel import Session, SQLModel, create_engine, select

from app.db import migrar
from app.models import EventoTecnico, Familiar, Vinculo
from app.models.enums import EstadoVinculo

from .test_p21_cuentas import (  # noqa: F401  (fixtures `cuidador_y_carmen` y `real`)
    AVISO,
    CLAVE_LUCIA,
    con,
    cuidador_y_carmen,
    entrar,
    platica,
    real,
    registrar_cuidador,
    registrar_persona,
)

ROSA = {"nombre": "Rosa", "telefono": "5500000021", "pin": "40718263"}
LUCIA_PARA_ROSA = {
    "nombre_pila": "Lucy", "parentesco": "sobrina", "telefono": "5500000101", "correo": "otra@ejemplo.com",
    "apodos": ["Güera"],
}
NUEVA_PARA_ROSA = {**LUCIA_PARA_ROSA, "nombre_pila": "Tere", "telefono": "5500000444", "correo": "tere@ejemplo.com"}


def _rosa(cliente):
    r = registrar_persona(cliente, **ROSA)
    assert r.status_code == 201, r.text
    return r.json()["token"], r.json()["usuario"]["id"]


def _agregar(cliente, token, persona_id, datos):
    return cliente.post(f"/personas/{persona_id}/contactos", json=datos, headers=con(token))


def _vinculos(cliente, token, persona_id):
    return cliente.get(f"/personas/{persona_id}/vinculos", headers=con(token)).json()


def _familiares(motor):
    with Session(motor) as db:
        return db.exec(select(Familiar)).all()


# --- Alta: el teléfono identifica al contacto ------------------------------------------------------------------


def test_un_telefono_nuevo_crea_el_contacto_con_un_id_que_no_lleva_el_nombre(real, motor):
    rosa, rosa_id = _rosa(real)
    r = _agregar(real, rosa, rosa_id, NUEVA_PARA_ROSA)
    assert r.status_code == 201, r.text
    familiar_id = r.json()["familiar_id"]
    assert "TERE" not in familiar_id.upper()
    with Session(motor) as db:
        vinculo = db.get(Vinculo, (rosa_id, familiar_id))
        assert vinculo.apodos == ["Güera"] and vinculo.nombre_dado == "Tere"


def test_si_el_telefono_ya_existe_solo_se_crea_el_vinculo(cuidador_y_carmen, motor):
    cliente, _, _, _ = cuidador_y_carmen
    rosa, rosa_id = _rosa(cliente)
    antes = len(_familiares(motor))
    r = _agregar(cliente, rosa, rosa_id, LUCIA_PARA_ROSA)
    assert r.status_code == 201, r.text
    assert len(_familiares(motor)) == antes  # Lucía no se duplica
    with Session(motor) as db:
        lucia = db.exec(select(Familiar).where(Familiar.telefono == "5500000101")).one()
        assert lucia.nombre_pila == "Lucía" and lucia.correo == "lucia@ejemplo.com"  # nombre y correo del contacto
        vinculo = db.get(Vinculo, (rosa_id, lucia.id))
        assert (vinculo.parentesco, vinculo.apodos, vinculo.estado) == ("sobrina", ["Güera"], EstadoVinculo.INVITADO)


def test_a_quien_lo_agrega_se_le_responde_igual_exista_o_no(cuidador_y_carmen):
    cliente, _, _, _ = cuidador_y_carmen
    rosa, rosa_id = _rosa(cliente)
    existente = _agregar(cliente, rosa, rosa_id, LUCIA_PARA_ROSA).json()
    nueva = _agregar(cliente, rosa, rosa_id, NUEVA_PARA_ROSA).json()
    assert existente.keys() == nueva.keys()
    assert "LUC" not in existente["familiar_id"].upper()
    # En su lista lo ve con el nombre que ella dio, sin teléfono, hasta que lo acepte.
    fila = next(v for v in _vinculos(cliente, rosa, rosa_id) if v["familiar_id"] == existente["familiar_id"])
    assert (fila["nombre_pila"], fila["estado"], fila["telefono"]) == ("Lucy", "invitado", None)


def test_el_mismo_telefono_dos_veces_para_la_misma_persona_se_rechaza(real):
    rosa, rosa_id = _rosa(real)
    assert _agregar(real, rosa, rosa_id, NUEVA_PARA_ROSA).status_code == 201
    r = _agregar(real, rosa, rosa_id, {**NUEVA_PARA_ROSA, "nombre_pila": "Teresa"})
    assert r.status_code == 409 and r.json()["detail"]["motivo"] == "ya_en_su_lista"


# --- El familiar que ya tiene cuenta acepta el vínculo nuevo ------------------------------------------------------


def test_lucia_ve_la_invitacion_de_rosa_la_acepta_y_rosa_la_autoriza(cuidador_y_carmen):
    cliente, lucia, _, carmen_id = cuidador_y_carmen
    rosa, rosa_id = _rosa(cliente)
    lucia_id = _agregar(cliente, rosa, rosa_id, LUCIA_PARA_ROSA).json()["familiar_id"]
    # Mientras no la acepte, Rosa no aparece entre sus personas, solo como invitación.
    assert [p["persona_id"] for p in cliente.get("/familiar/personas", headers=con(lucia)).json()] == [carmen_id]
    invitaciones = cliente.get("/familiar/invitaciones", headers=con(lucia)).json()
    assert invitaciones == [{"persona_id": rosa_id, "nombre_pila": "Rosa", "parentesco": "sobrina"}]
    r = cliente.post(f"/familiar/invitaciones/{rosa_id}", json={"acepta": True}, headers=con(lucia))
    assert r.status_code == 200 and r.json()["estado"] == "aceptado"
    assert cliente.get("/familiar/invitaciones", headers=con(lucia)).json() == []
    # Ya aceptada, Rosa la ve con su nombre de contacto; y la autoriza como siempre.
    fila = next(v for v in _vinculos(cliente, rosa, rosa_id) if v["familiar_id"] == lucia_id)
    assert (fila["nombre_pila"], fila["estado"]) == ("Lucía", "aceptado")
    r = cliente.put(f"/personas/{rosa_id}/vinculos/{lucia_id}", json={"decision": "autorizar"}, headers=con(rosa))
    assert r.status_code == 200, r.text
    personas = {p["persona_id"] for p in cliente.get("/familiar/personas", headers=con(lucia)).json()}
    assert personas == {carmen_id, rosa_id}


def test_si_lucia_no_acepta_rosa_no_la_tiene_en_su_familia(cuidador_y_carmen, motor):
    cliente, lucia, _, _ = cuidador_y_carmen
    rosa, rosa_id = _rosa(cliente)
    lucia_id = _agregar(cliente, rosa, rosa_id, LUCIA_PARA_ROSA).json()["familiar_id"]
    r = cliente.post(f"/familiar/invitaciones/{rosa_id}", json={"acepta": False}, headers=con(lucia))
    assert r.status_code == 200 and r.json()["estado"] == "revocado"
    with Session(motor) as db:
        assert db.get(Vinculo, (rosa_id, lucia_id)).estado == EstadoVinculo.REVOCADO


def test_con_el_codigo_y_su_contrasena_de_siempre_lucia_acepta_sin_crear_otra_cuenta(cuidador_y_carmen):
    cliente, _, _, _ = cuidador_y_carmen
    rosa, rosa_id = _rosa(cliente)
    alta = _agregar(cliente, rosa, rosa_id, LUCIA_PARA_ROSA).json()
    mala = cliente.post("/cuentas/invitacion", json={"codigo": alta["codigo"], "contrasena": "no-es-la-suya-123", "aviso_version": AVISO})
    assert mala.status_code == 401
    buena = cliente.post("/cuentas/invitacion", json={"codigo": alta["codigo"], "contrasena": CLAVE_LUCIA, "aviso_version": AVISO})
    assert buena.status_code == 200, buena.text
    assert buena.json()["usuario"]["id"] == alta["familiar_id"]
    fila = next(v for v in _vinculos(cliente, rosa, rosa_id) if v["familiar_id"] == alta["familiar_id"])
    assert fila["estado"] == "aceptado"


def test_una_invitacion_de_antes_de_tener_cuenta_no_se_acepta_en_la_app_solo_con_su_codigo(real):
    """Si alguien abre después una cuenta con ese teléfono, no hereda las invitaciones que otros le mandaron."""
    rosa, rosa_id = _rosa(real)
    alta = _agregar(real, rosa, rosa_id, NUEVA_PARA_ROSA).json()  # Tere aún no tiene cuenta
    r = registrar_cuidador(
        real, nombre="Tere", telefono="5500000444", correo="tere-cuidadora@ejemplo.com",
        persona={"nombre": "Chelo", "telefono": "5500000044", "pin": "52918364"},
    )
    assert r.status_code == 201, r.text
    tere = r.json()["token"]
    assert r.json()["usuario"]["id"] == alta["familiar_id"]  # el mismo contacto, sin duplicarse
    assert real.get("/familiar/invitaciones", headers=con(tere)).json() == []
    assert real.post(f"/familiar/invitaciones/{rosa_id}", json={"acepta": True}, headers=con(tere)).status_code == 404


def test_registrar_como_cuidador_un_telefono_con_cuenta_se_rechaza(cuidador_y_carmen):
    cliente, _, _, _ = cuidador_y_carmen
    r = registrar_cuidador(
        cliente, correo="otro-correo@ejemplo.com", persona={"nombre": "Chelo", "telefono": "5500000044", "pin": "52918364"},
    )
    assert r.status_code == 409 and r.json()["detail"]["motivo"] == "telefono_en_uso"


# --- Apodos por vínculo -------------------------------------------------------------------------------------------


def test_cochi_reconoce_a_lucia_por_como_la_llama_rosa_y_no_por_los_apodos_de_otra_persona(cuidador_y_carmen, motor):
    cliente, lucia, _, _ = cuidador_y_carmen
    rosa, rosa_id = _rosa(cliente)
    lucia_id = _agregar(cliente, rosa, rosa_id, LUCIA_PARA_ROSA).json()["familiar_id"]
    cliente.post(f"/familiar/invitaciones/{rosa_id}", json={"acepta": True}, headers=con(lucia))
    cliente.put(f"/personas/{rosa_id}/vinculos/{lucia_id}", json={"decision": "autorizar"}, headers=con(rosa))
    cliente.put(f"/personas/{rosa_id}/consentimientos/compartir_familiar", json={"vigente": True}, headers=con(rosa))
    _, (respuesta,) = platica(cliente, rosa, "Avísale a Güera que me llame, por favor.")
    assert "Lucía" in respuesta["respuesta"] or "Lucy" in respuesta["respuesta"]
    with Session(motor) as db:
        from app.models import Alerta

        (alerta,) = db.exec(select(Alerta).where(Alerta.persona_id == rosa_id)).all()
        assert alerta.familiar_objetivo_id == lucia_id


# --- Cambio de teléfono (#74) -------------------------------------------------------------------------------------


def test_el_familiar_cambia_su_telefono_y_queda_registrado_sin_los_numeros(cuidador_y_carmen, motor):
    cliente, lucia, _, carmen_id = cuidador_y_carmen
    r = cliente.put("/cuentas/telefono", json={"telefono": "55 0000 0199"}, headers=con(lucia))
    assert r.status_code == 200, r.text
    with Session(motor) as db:
        assert db.exec(select(Familiar).where(Familiar.telefono == "5500000199")).one()
        (evento,) = db.exec(select(EventoTecnico).where(EventoTecnico.persona_id == carmen_id)).all()
        assert evento.tipo.value == "telefono_de_contacto"
        assert "5500000" not in evento.motivo and "0199" not in evento.motivo


def test_no_se_puede_cambiar_al_telefono_de_otro_contacto(cuidador_y_carmen):
    cliente, lucia, _, _ = cuidador_y_carmen
    rosa, rosa_id = _rosa(cliente)
    _agregar(cliente, rosa, rosa_id, NUEVA_PARA_ROSA)
    r = cliente.put("/cuentas/telefono", json={"telefono": "5500000444"}, headers=con(lucia))
    assert r.status_code == 409 and r.json()["detail"]["motivo"] == "telefono_en_uso"


def test_la_persona_mayor_no_cambia_su_telefono_por_aqui(cuidador_y_carmen):
    cliente, _, carmen, _ = cuidador_y_carmen
    assert cliente.put("/cuentas/telefono", json={"telefono": "5500000199"}, headers=con(carmen)).status_code == 403


def test_el_principal_cambia_el_telefono_de_un_contacto_solo_si_no_tiene_cuenta(cuidador_y_carmen):
    cliente, lucia, _, carmen_id = cuidador_y_carmen
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    fer_id = cliente.post(f"/personas/{carmen_id}/contactos", json=fer, headers=con(lucia)).json()["familiar_id"]
    ruta = f"/personas/{carmen_id}/contactos/{fer_id}/telefono"
    assert cliente.put(ruta, json={"telefono": "5500000405"}, headers=con(lucia)).status_code == 200
    # Lucía tiene cuenta: su teléfono solo lo cambia ella.
    lucia_id = next(v["familiar_id"] for v in _vinculos(cliente, lucia, carmen_id) if v["nombre_pila"] == "Lucía")
    r = cliente.put(f"/personas/{carmen_id}/contactos/{lucia_id}/telefono", json={"telefono": "5500000406"}, headers=con(lucia))
    assert r.status_code == 409 and r.json()["detail"]["motivo"] == "tiene_cuenta"


def test_solo_el_principal_cambia_el_telefono_de_un_contacto(cuidador_y_carmen):
    cliente, lucia, carmen, carmen_id = cuidador_y_carmen
    fer = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "5500000403", "correo": "fer@ejemplo.com"}
    fer_id = cliente.post(f"/personas/{carmen_id}/contactos", json=fer, headers=con(lucia)).json()["familiar_id"]
    r = cliente.put(f"/personas/{carmen_id}/contactos/{fer_id}/telefono", json={"telefono": "5500000405"}, headers=con(carmen))
    assert r.status_code == 403


# --- Migración de bases anteriores ----------------------------------------------------------------------------------


def _base_vieja(tmp_path, telefonos):
    """Una base como las de P23: apodos en el familiar, sin apodos en el vínculo y sin teléfono único."""
    motor = create_engine(f"sqlite:///{tmp_path / 'vieja.db'}")
    SQLModel.metadata.create_all(motor)
    with motor.begin() as c:
        c.execute(text("DROP INDEX IF EXISTS ux_familiar_telefono"))
        c.execute(text("ALTER TABLE vinculo DROP COLUMN apodos"))
        c.execute(text("ALTER TABLE vinculo DROP COLUMN nombre_dado"))
        c.execute(text("ALTER TABLE familiar ADD COLUMN apodos JSON NOT NULL DEFAULT '[]'"))
        c.execute(text("INSERT INTO persona (id, alias, nombre_pila, alcaldia, telefono, activa) VALUES ('P-1', 'Doña Ana', 'Ana', 'Coyoacán', '5500000001', 1)"))
        for i, tel in enumerate(telefonos):
            c.execute(text("INSERT INTO familiar (id, nombre_pila, telefono, correo, apodos) VALUES (:id, 'Paco', :t, NULL, :a)"),
                      {"id": f"F-{i}", "t": tel, "a": '["el flaco"]'})
            c.execute(text("INSERT INTO vinculo (persona_id, familiar_id, parentesco, orden, estado, alta_por, fecha_estado) "
                           "VALUES ('P-1', :id, 'hijo', :o, 'autorizado', 'persona', '2026-11-20 10:00:00')"), {"id": f"F-{i}", "o": i + 1})
    return motor


def test_la_migracion_pasa_los_apodos_al_vinculo_y_hace_unico_el_telefono(tmp_path):
    motor = _base_vieja(tmp_path, ["5500000301", "5500000302"])
    aviso = migrar(motor)
    with Session(motor) as db:
        assert all(v.apodos == ["el flaco"] for v in db.exec(select(Vinculo)).all())
    columnas = {c["name"] for c in inspect(motor).get_columns("familiar")}
    assert "apodos" not in columnas
    indices = {i["name"]: i["unique"] for i in inspect(motor).get_indexes("familiar")}
    assert indices.get("ux_familiar_telefono") in (True, 1)
    assert not any("repetidos" in a for a in aviso)


def test_con_telefonos_repetidos_la_migracion_lo_dice_y_no_fusiona_nada(tmp_path):
    motor = _base_vieja(tmp_path, ["5500000301", "5500000301"])
    aviso = migrar(motor)
    assert any("repetidos" in a for a in aviso)
    with Session(motor) as db:
        assert len(db.exec(select(Familiar)).all()) == 2  # no se borra ni se junta nada
    assert "ux_familiar_telefono" not in {i["name"] for i in inspect(motor).get_indexes("familiar")}
    assert migrar(motor) is not None  # arrancar otra vez no falla

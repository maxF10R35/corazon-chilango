"""Pantalla de administración (P18, docs/04 §3): sesión con contraseña, conteos de usuarios, cifras de uso de la IA y
parámetros. Solo números y valores cerrados: nunca texto de una plática ni datos de una persona.

La contraseña es temporal en esta etapa (decisión del equipo, 26/11): en api/.env va solo su hash y la sesión vive en
la memoria de la API (se pierde al reiniciarla).
"""

import secrets
import time
from datetime import date, timedelta
from typing import Any

from sqlmodel import Session, col, func, select

from ..archivos_semilla import leer_json_semilla
from ..config import get_settings
from ..domain import clock
from ..domain.clave_admin import BloqueoIntentos, verificar
from ..models import ContadorDiario, Coordinador, Persona, Vinculo
from ..models.enums import EstadoVinculo

ACTOR_ID = "ADMIN"


class SinClaveConfigurada(Exception):
    pass


class EsperaPorIntentos(Exception):
    def __init__(self, espera_s: float):
        self.espera_s = espera_s


class ClaveIncorrecta(Exception):
    def __init__(self, intentos_restantes: int, espera_s: float):
        self.intentos_restantes = intentos_restantes
        self.espera_s = espera_s


_sesiones: dict[str, float] = {}  # token → hasta cuándo vale (tiempo real, monotónico)
bloqueo = BloqueoIntentos()


def entrar(clave: str) -> tuple[str, float]:
    """Devuelve (token, segundos que vale). Cada 3 fallos: 5 min, luego 10 min y después 1 h de espera."""
    guardado = get_settings().admin_clave_hash
    if not guardado:
        raise SinClaveConfigurada
    espera = bloqueo.espera_restante()
    if espera > 0:
        raise EsperaPorIntentos(espera)
    if not verificar(clave, guardado):
        espera = bloqueo.fallo()
        raise ClaveIncorrecta(0 if espera else bloqueo.intentos_restantes(), espera)
    bloqueo.acierto()
    token = secrets.token_urlsafe(24)
    duracion = get_settings().admin_sesion_horas * 3600
    _sesiones[token] = time.monotonic() + duracion
    return token, duracion


def sesion_valida(token: str | None) -> bool:
    if not token:
        return False
    hasta = _sesiones.get(token)
    if hasta is None or hasta <= time.monotonic():
        _sesiones.pop(token, None)
        return False
    return True


def salir(token: str | None) -> None:
    if token:
        _sesiones.pop(token, None)


def reiniciar() -> None:
    """Para las pruebas: sin sesiones ni intentos fallidos."""
    global bloqueo
    _sesiones.clear()
    bloqueo = BloqueoIntentos()


# --- Conteos -------------------------------------------------------------------------------------------------------


def usuarios(db: Session) -> dict[str, int]:
    def contar(*condiciones) -> int:
        return int(db.exec(select(func.count()).select_from(Vinculo).where(*condiciones)).one())

    autorizado = Vinculo.estado == EstadoVinculo.AUTORIZADO
    sin_autorizar = col(Vinculo.estado).in_(
        [EstadoVinculo.SOLICITUD_PENDIENTE, EstadoVinculo.INVITADO, EstadoVinculo.ACEPTADO]
    )
    return {
        "personas_mayores": int(db.exec(select(func.count()).select_from(Persona).where(Persona.activa)).one()),
        "familiares_principales": contar(autorizado, Vinculo.orden == 1),
        "demas_contactos": contar(autorizado, col(Vinculo.orden) > 1),
        "contactos_sin_autorizar": contar(sin_autorizar),
        "coordinacion": int(db.exec(select(func.count()).select_from(Coordinador)).one()),
    }


def uso(db: Session, dias: int = 7) -> dict[str, Any]:
    """Cifras por día real de los últimos `dias` (los días sin uso salen en cero) y totales del periodo."""
    hoy = clock.ahora_real().date()
    desde = hoy - timedelta(days=dias - 1)
    filas = db.exec(select(ContadorDiario).where(col(ContadorDiario.dia) >= desde)).all()
    por_dia: dict[date, dict[str, Any]] = {
        desde + timedelta(days=i): {
            "dia": (desde + timedelta(days=i)).isoformat(),
            "turnos_ia": 0,
            "turnos_guion": 0,
            "llamadas": 0,
            "tokens_entrada": 0,
            "tokens_salida": 0,
            "usd": 0.0,
            "respaldos": 0,
            "segundos_suma": 0.0,
            "segundos_n": 0,
            "segundos_maximo": 0.0,
        }
        for i in range(dias)
    }
    respaldos: dict[str, int] = {}
    marcas: dict[str, int] = {}
    modelos: dict[str, dict[str, float]] = {}
    for f in filas:
        d = por_dia.get(f.dia)
        if d is None:
            continue
        match f.categoria:
            case "turno":
                d["turnos_ia" if f.clave == "ia" else "turnos_guion"] += f.cantidad
            case "llamada":
                d["llamadas"] += f.cantidad
                modelos.setdefault(f.clave, {"llamadas": 0, "usd": 0.0, "suma": 0.0, "n": 0, "maximo": 0.0})["llamadas"] += f.cantidad
            case "tokens":
                if f.clave in ("entrada", "salida"):
                    d[f"tokens_{f.clave}"] += f.cantidad
            case "usd":
                d["usd"] += f.suma
                modelos.setdefault(f.clave, {"llamadas": 0, "usd": 0.0, "suma": 0.0, "n": 0, "maximo": 0.0})["usd"] += f.suma
            case "respaldo":
                d["respaldos"] += f.cantidad
                respaldos[f.clave] = respaldos.get(f.clave, 0) + f.cantidad
            case "marca":
                marcas[f.clave] = marcas.get(f.clave, 0) + f.cantidad
            case "segundos":
                d["segundos_suma"] += f.suma
                d["segundos_n"] += f.cantidad
                d["segundos_maximo"] = max(d["segundos_maximo"], f.maximo)
                m = modelos.setdefault(f.clave, {"llamadas": 0, "usd": 0.0, "suma": 0.0, "n": 0, "maximo": 0.0})
                m["suma"] += f.suma
                m["n"] += f.cantidad
                m["maximo"] = max(m["maximo"], f.maximo)
    dias_lista = []
    for d in por_dia.values():
        n = d.pop("segundos_n")
        suma = d.pop("segundos_suma")
        d["segundos_promedio"] = round(suma / n, 2) if n else None
        d["usd"] = round(d["usd"], 4)
        d["segundos_maximo"] = round(d["segundos_maximo"], 2)
        dias_lista.append(d)
    total_usd = db.exec(select(func.sum(ContadorDiario.suma)).where(ContadorDiario.categoria == "usd")).one() or 0.0
    return {
        "dias": dias_lista,
        "modelos": {
            nombre: {
                "llamadas": int(m["llamadas"]),
                "usd": round(m["usd"], 4),
                "segundos_promedio": round(m["suma"] / m["n"], 2) if m["n"] else None,
                "segundos_maximo": round(m["maximo"], 2),
            }
            for nombre, m in sorted(modelos.items())
        },
        "respaldos": dict(sorted(respaldos.items())),
        "seguridad": {
            "posible_crisis": marcas.get("posible_crisis", 0),
            "marca_crisis": marcas.get("marca_crisis", 0),
            "crisis_por_ia": marcas.get("crisis_por_ia", 0),
            "filtro": marcas.get("filtro", 0),
        },
        "gasto_total_usd": round(float(total_usd), 4),
        "tope_usd": get_settings().ia_tope_usd,
    }


def parametros() -> dict[str, Any]:
    """Valores ⚙ para consultar (no se cambian desde aquí). Nunca la clave de Anthropic ni el hash."""
    reglas = leer_json_semilla("config_reglas.json")
    ajustes = get_settings()
    return {
        "r2_minimo": reglas["R2_patron"]["minimo"],
        "r2_ventana_dias": reglas["R2_patron"]["ventana_dias_con_platica"],
        "r3_dias_sin_platica": reglas["R3_inactividad"]["dias_sin_sesion"],
        "pausa_maxima_dias": reglas["R3_inactividad"]["pausa_maxima_dias"],
        "tolerancia_horas": {nivel: datos["tolerancia_horas"] for nivel, datos in reglas["niveles"].items()},
        "r5_tolerancia_horas": reglas["R5"]["tolerancia_horas"],
        "coordinacion_llama_911_tras_min": reglas["R4"]["coordinacion_llama_911_tras_min"],
        "max_menciones_linea_vida": reglas["R4"]["max_menciones_linea_vida"],
        "platica_inactiva_min": reglas["conversacion"]["inactividad_max_min"],
        "consentimiento_vigencia_dias": reglas["consentimientos"]["vigencia_dias"],
        "linea_base_dias": reglas["linea_base"]["dias_minimos"],
        "version_clasificador": reglas["version_clasificador"],
        "ia_modelo_cochi": ajustes.ia_modelo_cochi,
        "ia_modelo_clasificador": ajustes.ia_modelo_clasificador,
        "ia_espera_cochi_s": ajustes.ia_espera_cochi_s,
        "ia_espera_clasificador_s": ajustes.ia_espera_clasificador_s,
        "ia_historial_turnos": ajustes.ia_historial_turnos,
        "ia_tope_usd": ajustes.ia_tope_usd,
    }

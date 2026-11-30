import type { DetalleAlerta, VistaAlerta } from '../api/client';
import { copy, formatear } from './es-MX';
import { fechaHora, fechaLarga } from './fechas';

const a = copy.alertas;

/** R4 inminente (nivel 4): Coordinación la tiene desde el inicio, con contador de minutos (D5, D7). */
export function esInminente(alerta: Pick<VistaAlerta, 'regla' | 'nivel'>): boolean {
  return alerta.regla === 'R4' && alerta.nivel === 4;
}

/** Motivo en lenguaje simple por regla (P08). */
export function motivoDe(alerta: VistaAlerta): string {
  if (alerta.regla === 'R5') {
    return alerta.contacto_solicitado ? formatear(a.motivos.R5, { contacto: alerta.contacto_solicitado }) : a.motivos.R5SinNombre;
  }
  return a.motivos[alerta.regla];
}

/** Nivel en lenguaje simple (docs/04 §4); los nombres internos no se muestran. R5 no tiene nivel. */
export function nivelDe(alerta: VistaAlerta): string | null {
  if (alerta.nivel === null) return null;
  return copy.niveles[alerta.nivel as 1 | 2 | 3 | 4] ?? null;
}

export function responsableDe(alerta: VistaAlerta): string {
  if (!alerta.responsable) return a.sinAsignar;
  if (alerta.responsable.tipo === 'coordinacion') return a.laTieneCoordinacion;
  return formatear(a.laTiene, { nombre: alerta.responsable.nombre });
}

/** «Vence en 5 h», «Vence en 40 min», «Ya venció el plazo» o «Se cerró el…». */
export function tiempoDe(alerta: VistaAlerta): string | null {
  if (!alerta.abierta) return alerta.cerrada_en ? formatear(a.cerrada, { fecha: fechaLarga(alerta.cerrada_en) }) : null;
  const s = alerta.segundos_restantes;
  if (s === null) return null;
  if (s <= 0) return a.vencio;
  return formatear(a.venceEn, { tiempo: duracion(s / 60) });
}

/** «40 min», «5 h» o «4 h 30 min». */
export function duracion(minutos: number): string {
  const total = Math.round(minutos);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h === 0 ? formatear(a.minutos, { m }) : m === 0 ? formatear(a.horas, { h }) : formatear(a.horasMinutos, { h, m });
}

/** «Se avisó a Marco el 23 nov, 15:00»: cuando la alerta cambió de manos (vencimiento, «No puedo atender», apoyo). */
export function seAvisoDe(alerta: VistaAlerta): string | null {
  if (!alerta.abierta || !alerta.responsable || alerta.inicio_responsable === alerta.creada_en) return null;
  const nombre = alerta.responsable.tipo === 'coordinacion' ? a.coordinacion : alerta.responsable.nombre;
  return formatear(a.seAviso, { nombre, fecha: fechaHora(alerta.inicio_responsable) });
}

type Quien = { actor_tipo: string; actor_nombre: string | null };

function quien(actor: Quien): string {
  if (actor.actor_tipo === 'coordinacion') return a.coordinacion;
  return actor.actor_nombre ?? a.automatico;
}

/** Historial: quién hizo qué y cuándo, con nombres; los motivos internos del servidor no se muestran. */
export function historialDe(detalle: DetalleAlerta): { fecha: string; texto: string }[] {
  const eventos = detalle.eventos.map(e => ({
    fecha: e.fecha,
    texto:
      e.de_estado === e.a_estado
        ? formatear(a.informacion, { fecha: fechaHora(e.fecha), quien: quien(e) })
        : formatear(a.cambioEstado, { fecha: fechaHora(e.fecha), quien: quien(e), estado: e.a_estado }),
  }));
  const acciones = detalle.acciones.map(acc => {
    const accion = a.tiposAccion[acc.tipo] ?? acc.tipo;
    const valores = { fecha: fechaHora(acc.fecha), quien: quien(acc), accion, nota: acc.nota ?? '' };
    return { fecha: acc.fecha, texto: formatear(acc.nota ? a.accionConNota : a.accion, valores) };
  });
  return [...eventos, ...acciones].sort((x, y) => x.fecha.localeCompare(y.fecha));
}

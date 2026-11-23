/** Fechas en español de México y en la hora de CDMX (la API manda ISO 8601 con zona). */
const FORMATO = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Mexico_City',
});

export function fechaLarga(iso: string): string {
  try {
    return FORMATO.format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

const DIA = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', timeZone: 'America/Mexico_City' });

/** «lun 17» para una fecha de calendario (AAAA-MM-DD) de la semana del MIS. */
export function diaCorto(fecha: string): string {
  try {
    return DIA.format(new Date(`${fecha}T12:00:00-06:00`)).replace(/\./g, '');
  } catch {
    return fecha;
  }
}

const FECHA_HORA = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'America/Mexico_City',
});

/** «23 nov, 15:00» para eventos de una alerta. */
export function fechaHora(iso: string): string {
  try {
    return FECHA_HORA.format(new Date(iso)).replace(/\./g, '');
  } catch {
    return iso;
  }
}

const CON_DIA = new Intl.DateTimeFormat('es-MX', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'America/Mexico_City',
});

/** «lun 23 nov, 15:00»: la hora del reloj simulado y cuándo vuelve a haber servicio. Se arma por partes: cada motor de Intl pone puntos y «de»
 * en lugares distintos. */
export function fechaConDia(iso: string): string {
  try {
    const partes = Object.fromEntries(CON_DIA.formatToParts(new Date(iso)).map(p => [p.type, p.value.replace(/\./g, '')]));
    return `${partes.weekday} ${partes.day} ${partes.month}, ${partes.hour}:${partes.minute}`;
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

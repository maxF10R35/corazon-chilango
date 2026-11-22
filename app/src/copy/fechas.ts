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

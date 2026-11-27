/** Cifras de la pantalla de Administración (P18) con las unidades de es-MX.ts. */
import { copy, formatear } from '../../copy/es-MX';

const u = copy.administracion.unidades;

/** Dólares: con 4 decimales si es menos de un centavo, para que no se vea como cero. */
export function dolares(n: number): string {
  if (n > 0 && n < 0.01) return n.toFixed(4);
  return n.toFixed(2);
}

/** «5 min» o «1 h» (redondeado hacia arriba). */
export function espera(segundos: number): string {
  if (segundos >= 3600) return formatear(u.horas, { n: Math.ceil(segundos / 3600) });
  return formatear(u.minutos, { n: Math.max(1, Math.ceil(segundos / 60)) });
}

/** Un plazo en horas: «24 h», «1.5 h» o «15 min» si es menos de una hora. */
export function plazo(horas: number): string {
  if (horas < 1) return formatear(u.minutos, { n: Math.round(horas * 60) });
  return formatear(u.horas, { n: horas });
}

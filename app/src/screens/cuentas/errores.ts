import { ErrorApi } from '../../api/client';
import { copy, formatear } from '../../copy/es-MX';
import { mensajeDeError } from '../persona/permisos';

const e = copy.cuentas.errores;

/** El mensaje de un error de cuentas (P21): el `motivo` cerrado de la API, en palabras; nunca su texto. */
export function mensajeDeCuenta(error: unknown): string {
  if (error instanceof ErrorApi && error.motivo) {
    if (error.motivo === 'espera' || (error.motivo === 'credencial' && (error.numeros.espera_s ?? 0) > 0)) {
      const minutos = Math.max(1, Math.ceil((error.numeros.espera_s ?? 60) / 60));
      const espera = minutos === 1 ? e.esperaUno : formatear(e.espera, { minutos });
      return error.motivo === 'espera' ? espera : `${e.credencial} ${espera}`;
    }
    if (e[error.motivo]) return e[error.motivo];
  }
  return mensajeDeError(error);
}

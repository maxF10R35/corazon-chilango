import { api } from '../../api/client';
import { copy } from '../../copy/es-MX';
import type { Confirmar } from './permisos';

/**
 * «Borrar mi historial» en dos pasos (decisión del equipo en P07). Tras dejar de compartir, el primer paso es
 * la pregunta de docs/01 §7: «¿conservar o borrar?». Devuelve true si se borró.
 */
export async function borrarHistorial(personaId: string, confirmar: Confirmar, trasRevocar = false): Promise<boolean> {
  const primero = trasRevocar ? copy.historial.preguntaTrasRevocar : copy.historial.primerPaso;
  if (!(await confirmar(primero))) return false;
  if (!(await confirmar(copy.historial.segundoPaso))) return false;
  await api.borrarHistorial(personaId);
  return true;
}

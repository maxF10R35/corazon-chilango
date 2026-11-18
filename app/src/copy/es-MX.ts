/**
 * Todo texto visible de la app vive aquí (CLAUDE.md §3, regla 7).
 * Revisión: python ../tools/check_lenguaje.py src
 * Trato de "usted" a la persona mayor.
 */

export const APP_NAME = 'Corazón Chilango';

export const copy = {
  estadoApi: {
    titulo: 'Estado del servidor',
    subtitulo: 'Pantalla temporal de la fase 1',
    consultando: 'Consultando…',
    ok: 'Conectado: {status}',
    error: 'Sin conexión con el servidor',
    detalleError: 'Revise que la API esté encendida en {url}.',
    modo: 'Modo: {modo}',
    servidor: 'Servidor: {url}',
    reintentar: 'Volver a consultar',
    reintentarAyuda: 'Consulta otra vez el estado del servidor',
  },
} as const;

/** Sustituye {clave} por su valor: formatear('Modo: {modo}', { modo: 'demo' }). */
export function formatear(texto: string, valores: Record<string, string | number>): string {
  return texto.replace(/\{(\w+)\}/g, (coincidencia, clave: string) =>
    clave in valores ? String(valores[clave]) : coincidencia,
  );
}

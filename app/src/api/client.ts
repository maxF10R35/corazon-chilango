/**
 * Cliente HTTP de la API. La URL sale de EXPO_PUBLIC_API_URL (app/.env).
 * Navegador y emulador de iOS: http://localhost:8000 · Emulador de Android: http://10.0.2.2:8000
 * Celular físico: la IP de la computadora en la red (ver README).
 */

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000').replace(/\/+$/, '');
const TIEMPO_LIMITE_MS = 8000;

export type Salud = {
  status: string;
  app: string;
  modo: string;
};

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    readonly estado?: number,
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), TIEMPO_LIMITE_MS);
  try {
    const respuesta = await fetch(`${API_URL}${ruta}`, { ...opciones, signal: control.signal });
    if (!respuesta.ok) {
      throw new ErrorApi(`HTTP ${respuesta.status} en ${ruta}`, respuesta.status);
    }
    return (await respuesta.json()) as T;
  } catch (error) {
    if (error instanceof ErrorApi) throw error;
    throw new ErrorApi(`No se pudo conectar con ${API_URL}`);
  } finally {
    clearTimeout(temporizador);
  }
}

export const api = {
  url: API_URL,
  salud: () => pedir<Salud>('/health'),
};

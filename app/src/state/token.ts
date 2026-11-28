/**
 * La sesión del modo real (P21, docs/01 §9) en el teléfono: solo el token, en el almacenamiento cifrado del sistema
 * (expo-secure-store). Nada de la persona ni de sus pláticas. En la web no hay almacenamiento cifrado: el token vive
 * solo en memoria y al recargar la página hay que entrar de nuevo.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const CLAVE = 'corazon-chilango.sesion';
let enMemoria: string | null = null;

const cifrado = Platform.OS !== 'web';

export async function leerToken(): Promise<string | null> {
  if (!cifrado) return enMemoria;
  try {
    return await SecureStore.getItemAsync(CLAVE);
  } catch {
    return null;
  }
}

export async function guardarToken(token: string): Promise<void> {
  enMemoria = token;
  if (!cifrado) return;
  try {
    await SecureStore.setItemAsync(CLAVE, token);
  } catch {
    // Sin almacenamiento cifrado: la sesión dura mientras la app esté abierta.
  }
}

export async function borrarToken(): Promise<void> {
  enMemoria = null;
  if (!cifrado) return;
  try {
    await SecureStore.deleteItemAsync(CLAVE);
  } catch {
    // nada que borrar
  }
}

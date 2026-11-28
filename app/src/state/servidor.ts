/**
 * La dirección del servidor en el teléfono (P17): se escribe una vez en «Servidor» y se recuerda. Es lo único que la
 * app guarda en el aparato, junto con el token de la sesión del modo real (P21, cifrado: state/token.ts); nunca nada
 * de las pláticas (CLAUDE.md, regla 1). En el navegador no se usa: la web ya
 * sabe dónde está su API.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { fijarServidor } from '../api/client';

const CLAVE = 'corazon-chilango:servidor';

export const SE_ELIGE_SERVIDOR = Platform.OS !== 'web';

/** Al abrir la app: si hay una dirección guardada, la usa. */
export async function cargarServidor(): Promise<void> {
  if (!SE_ELIGE_SERVIDOR) return;
  try {
    const guardado = await AsyncStorage.getItem(CLAVE);
    if (guardado) fijarServidor(guardado);
  } catch {
    // Sin almacenamiento: se usa la dirección de la compilación.
  }
}

export async function guardarServidor(url: string): Promise<void> {
  fijarServidor(url);
  await AsyncStorage.setItem(CLAVE, url);
}

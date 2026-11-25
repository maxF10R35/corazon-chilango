/**
 * Plática por voz (P15, docs/08 §8): lo que comparten la grabadora del teléfono (`grabadora.ts`) y la del navegador
 * (`grabadora.web.ts`). PRIVACIDAD (CLAUDE.md, regla 1): la grabación solo vive en memoria; se manda a la API en el
 * turno y se suelta. No se escribe en archivos ni en el almacenamiento del navegador.
 */
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import { Platform } from 'react-native';

export type Grabacion = { cuerpo: Blob | ArrayBuffer; tipo: string };

/** Se llama al terminar por el botón, por el silencio o por el máximo; `null` si no se captó nada. */
export type AlTerminar = (grabacion: Grabacion | null) => void;

export type Grabadora = {
  /** Si este aparato o navegador puede grabar (en el navegador hace falta https o localhost). */
  disponible: boolean;
  grabando: boolean;
  /** Abre el micrófono. Antes hay que tener el permiso (`pedirMicrofono`). */
  empezar(): Promise<void>;
  /** Cierra el micrófono y entrega la grabación por `AlTerminar`. */
  terminar(): void;
  /** Cierra el micrófono y tira lo grabado (al salir de la pantalla). */
  cancelar(): void;
};

export type PermisoMicrofono = 'concedido' | 'preguntar' | 'negado';

/** Solo consulta: no abre la pregunta del sistema, para que la app explique antes para qué es (docs/04 §4). */
export async function permisoDelMicrofono(): Promise<PermisoMicrofono> {
  if (Platform.OS === 'web') {
    // En el navegador, getRecordingPermissionsAsync abre la pregunta si todavía no se decide.
    try {
      const { state } = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      return state === 'granted' ? 'concedido' : state === 'denied' ? 'negado' : 'preguntar';
    } catch {
      return 'preguntar';
    }
  }
  try {
    const permiso = await getRecordingPermissionsAsync();
    return permiso.granted ? 'concedido' : permiso.canAskAgain ? 'preguntar' : 'negado';
  } catch {
    return 'preguntar';
  }
}

export async function pedirMicrofono(): Promise<boolean> {
  try {
    return (await requestRecordingPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

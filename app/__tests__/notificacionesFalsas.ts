/** expo-notifications simulado (P19): guarda lo programado y el permiso que decide cada prueba. */
export const programados: { identifier: string; content: { title: string; body: string }; trigger: Record<string, unknown> }[] = [];
export const estado = { permiso: 'granted' as 'granted' | 'undetermined' | 'denied', canAskAgain: true };

export function reiniciarNotificaciones(permiso: 'granted' | 'undetermined' | 'denied' = 'granted') {
  programados.length = 0;
  estado.permiso = permiso;
  estado.canAskAgain = permiso !== 'denied';
}

export const SchedulableTriggerInputTypes = { DAILY: 'daily' };
export const AndroidImportance = { HIGH: 4 };
export const setNotificationHandler = jest.fn();
export const setNotificationChannelAsync = jest.fn(async () => null);
export const getPermissionsAsync = jest.fn(async () => ({ status: estado.permiso, canAskAgain: estado.canAskAgain }));
export const requestPermissionsAsync = jest.fn(async () => {
  if (estado.permiso === 'undetermined') estado.permiso = 'granted';
  return { status: estado.permiso, canAskAgain: estado.canAskAgain };
});
export const getAllScheduledNotificationsAsync = jest.fn(async () => [...programados]);
export const cancelScheduledNotificationAsync = jest.fn(async (id: string) => {
  const i = programados.findIndex(p => p.identifier === id);
  if (i >= 0) programados.splice(i, 1);
});
export const scheduleNotificationAsync = jest.fn(async (pedido: (typeof programados)[number]) => {
  programados.push(pedido);
  return pedido.identifier;
});

// --- P23: avisos push ------------------------------------------------------------------------------------------------
type Respuesta = { notification: { request: { content: { data?: Record<string, unknown> }; trigger: { type?: string } | null } } };
export const push = {
  /** El identificador que daría Firebase; `null` = el APK no trae Firebase (getDevicePushTokenAsync falla). */
  token: 'token-fcm-de-prueba' as string | null,
  /** El aviso con el que se abrió la app (cerrada), si hubo. */
  ultima: null as Respuesta | null,
  alTocar: [] as ((r: Respuesta) => void)[],
  alCambiarToken: [] as ((t: { type: string; data: string }) => void)[],
};

export function reiniciarPush() {
  push.token = 'token-fcm-de-prueba';
  push.ultima = null;
  push.alTocar.length = 0;
  push.alCambiarToken.length = 0;
}

/** Un aviso push de alerta como lo entrega expo-notifications al tocarlo. */
export function avisoDeAlerta(): Respuesta {
  return { notification: { request: { content: { data: { abrir: 'alertas' } }, trigger: { type: 'push' } } } };
}

export const getDevicePushTokenAsync = jest.fn(async () => {
  if (!push.token) throw new Error('sin Firebase');
  return { type: 'android', data: push.token };
});
export const addPushTokenListener = jest.fn((fn: (t: { type: string; data: string }) => void) => {
  push.alCambiarToken.push(fn);
  return { remove: () => push.alCambiarToken.splice(push.alCambiarToken.indexOf(fn), 1) };
});
export const addNotificationResponseReceivedListener = jest.fn((fn: (r: Respuesta) => void) => {
  push.alTocar.push(fn);
  return { remove: () => push.alTocar.splice(push.alTocar.indexOf(fn), 1) };
});
export const getLastNotificationResponseAsync = jest.fn(async () => push.ultima);
export const clearLastNotificationResponseAsync = jest.fn(async () => {
  push.ultima = null;
});

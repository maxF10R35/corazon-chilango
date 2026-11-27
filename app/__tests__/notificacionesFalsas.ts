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

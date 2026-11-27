/**
 * Avisos de medicamentos en el teléfono (P19, docs/04 §3 punto 6). Se programan en el propio aparato con
 * expo-notifications: un aviso diario a la hora de cada medicamento activo, con su nombre (decisión del equipo del
 * 27/11, también en la pantalla bloqueada). Nada sale del teléfono. En la web no hay avisos: el recordatorio se ve
 * en «Platicar».
 */
import * as Notificaciones from 'expo-notifications';
import { Platform } from 'react-native';

import { api, type MedicamentoVista } from '../api/client';
import { copy, formatear } from '../copy/es-MX';

const n = copy.medicamentos.notificacion;
const CANAL = 'recordatorios';
const PREFIJO = 'medicamento-';

export const HAY_AVISOS = Platform.OS !== 'web';

export type PermisoDeAvisos = 'concedido' | 'pendiente' | 'negado' | 'no_aplica';

/** Una vez al abrir la app: los avisos se muestran aunque la app esté abierta. */
export function configurarAvisos(): void {
  if (!HAY_AVISOS) return;
  Notificaciones.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

export async function permisoDeAvisos(): Promise<PermisoDeAvisos> {
  if (!HAY_AVISOS) return 'no_aplica';
  const { status, canAskAgain } = await Notificaciones.getPermissionsAsync();
  if (status === 'granted') return 'concedido';
  return canAskAgain ? 'pendiente' : 'negado';
}

/** Lo pide la persona con «Permitir avisos», después de leer para qué es (como el micrófono, P15). */
export async function pedirPermisoDeAvisos(): Promise<PermisoDeAvisos> {
  if (!HAY_AVISOS) return 'no_aplica';
  await Notificaciones.requestPermissionsAsync();
  return permisoDeAvisos();
}

/**
 * Deja programado un aviso diario por medicamento activo y quita los demás. Sin el permiso «Recordatorios» o sin el
 * permiso de avisos del teléfono, no programa nada. Devuelve cuántos quedaron.
 */
export async function sincronizarAvisos(medicamentos: MedicamentoVista[], conRecordatorios: boolean): Promise<number> {
  if (!HAY_AVISOS) return 0;
  const programados = await Notificaciones.getAllScheduledNotificationsAsync();
  await Promise.all(
    programados
      .filter(p => p.identifier.startsWith(PREFIJO))
      .map(p => Notificaciones.cancelScheduledNotificationAsync(p.identifier)),
  );
  const activos = medicamentos.filter(m => m.estado === 'activo');
  if (!conRecordatorios || activos.length === 0 || (await permisoDeAvisos()) !== 'concedido') return 0;
  if (Platform.OS === 'android') {
    await Notificaciones.setNotificationChannelAsync(CANAL, { name: n.canal, importance: Notificaciones.AndroidImportance.HIGH });
  }
  for (const m of activos) {
    const [hora, minuto] = m.hora.split(':').map(Number);
    await Notificaciones.scheduleNotificationAsync({
      identifier: `${PREFIJO}${m.id}`,
      content: { title: n.titulo, body: formatear(n.cuerpo, { medicamento: m.nombre, hora: m.hora }) },
      trigger: { type: Notificaciones.SchedulableTriggerInputTypes.DAILY, hour: hora, minute: minuto, channelId: CANAL },
    });
  }
  return activos.length;
}

/** Lee los medicamentos y los permisos de la persona y sincroniza; si algo falla, se queda como estaba. */
export async function sincronizarAvisosDe(personaId: string): Promise<void> {
  if (!HAY_AVISOS || !personaId) return;
  try {
    const [{ medicamentos }, resumen] = await Promise.all([api.medicamentos(personaId), api.persona(personaId)]);
    await sincronizarAvisos(medicamentos, resumen.permisos_activos.includes('medicamentos'));
  } catch {
    // sin conexión: los avisos ya programados siguen
  }
}

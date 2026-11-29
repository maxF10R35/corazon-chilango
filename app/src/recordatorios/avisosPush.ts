/**
 * Avisos push (P23, docs/04 §3 punto 1h, docs/03 casos 26 y 28): solo en modo real, solo para familiares y
 * Coordinación, y solo en el teléfono (en la web no hay). Con el permiso de avisos, la app pide a Firebase el
 * identificador de este teléfono y se lo da a la API; la API lo borra al cerrar sesión. El aviso trae un texto fijo
 * («Tiene un aviso nuevo. Ábralo en la app.»): el detalle se ve al abrir Alertas (o Pendientes), con las reglas de
 * siempre. Sin `google-services.json` en el APK, Firebase no da identificador y todo sigue como en P22.
 */
import * as Notificaciones from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { api } from '../api/client';
import { APP_NAME, copy, formatear } from '../copy/es-MX';
import { useDemo } from '../state/demo';
import { HAY_AVISOS, pedirPermisoDeAvisos, permisoDeAvisos, type PermisoDeAvisos } from './avisos';

/** El mismo canal que nombra la API en el mensaje (api/app/servicios/push.py, CANAL_ANDROID). */
export const CANAL_AVISOS = 'avisos';

/** ¿Es un aviso de alerta (de la API) y no un recordatorio de medicamento? */
export function esAvisoDeAlerta(respuesta: Notificaciones.NotificationResponse | null | undefined): boolean {
  if (!respuesta) return false;
  const { content, trigger } = respuesta.notification.request;
  const datos = (content.data ?? {}) as Record<string, unknown>;
  return datos.abrir === 'alertas' || (trigger as { type?: string } | null)?.type === 'push';
}

/** Con el permiso ya dado: crea el canal y registra este teléfono en la API. Devuelve si quedó registrado. */
export async function registrarAvisosPush(): Promise<boolean> {
  if (!HAY_AVISOS || (await permisoDeAvisos()) !== 'concedido') return false;
  try {
    if (Platform.OS === 'android') {
      await Notificaciones.setNotificationChannelAsync(CANAL_AVISOS, {
        name: formatear(copy.avisosPush.canal, { app: APP_NAME }),
        importance: Notificaciones.AndroidImportance.HIGH,
      });
    }
    const { data } = await Notificaciones.getDevicePushTokenAsync();
    if (typeof data !== 'string' || !data) return false;
    await api.cuentas.registrarAparato(data);
    return true;
  } catch {
    return false; // sin Firebase en este APK o sin servidor: los avisos se ven al abrir la app
  }
}

/** Solo en modo real y en el teléfono: las demás veces la tarjeta y el registro no existen. */
export function useHayAvisosPush(): boolean {
  const { modo } = useDemo();
  return HAY_AVISOS && modo === 'real';
}

/**
 * En las pestañas del familiar y de Coordinación: registra el teléfono si ya hay permiso, lo vuelve a registrar si
 * Firebase lo cambia, y al tocar un aviso de alerta abre Alertas (o Pendientes), también si la app estaba cerrada.
 */
export function useAvisosPush(abrirAlertas: () => void): void {
  const activo = useHayAvisosPush();
  const abrir = useRef(abrirAlertas);
  abrir.current = abrirAlertas;
  useEffect(() => {
    if (!activo) return;
    void registrarAvisosPush();
    const token = Notificaciones.addPushTokenListener(({ data }) => {
      if (typeof data === 'string' && data) void api.cuentas.registrarAparato(data).catch(() => undefined);
    });
    const toque = Notificaciones.addNotificationResponseReceivedListener(respuesta => {
      if (esAvisoDeAlerta(respuesta)) abrir.current();
    });
    void Notificaciones.getLastNotificationResponseAsync()
      .then(respuesta => {
        if (!esAvisoDeAlerta(respuesta)) return;
        abrir.current();
        return Notificaciones.clearLastNotificationResponseAsync();
      })
      .catch(() => undefined);
    return () => {
      token.remove();
      toque.remove();
    };
  }, [activo]);
}

// «Ahora no» dura hasta cerrar la app (no se guarda): la tarjeta no vuelve en cada pantalla.
let pospuesto = false;

/** Para la tarjeta «Avisos en este teléfono»: el permiso, pedirlo y posponerlo. */
export function usePermisoDeAvisosPush() {
  const activo = useHayAvisosPush();
  const [permiso, setPermiso] = useState<PermisoDeAvisos | null>(null);
  const [oculta, setOculta] = useState(pospuesto);
  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    void permisoDeAvisos().then(p => vigente && setPermiso(p));
    return () => {
      vigente = false;
    };
  }, [activo]);
  const permitir = async () => {
    const nuevo = await pedirPermisoDeAvisos();
    setPermiso(nuevo);
    if (nuevo === 'concedido') await registrarAvisosPush();
  };
  const posponer = () => {
    pospuesto = true;
    setOculta(true);
  };
  return { visible: activo && !oculta && (permiso === 'pendiente' || permiso === 'negado'), permiso, permitir, posponer };
}

/** Para las pruebas. */
export function reiniciarAvisosPush(): void {
  pospuesto = false;
}

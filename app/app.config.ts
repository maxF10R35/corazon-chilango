import type { ExpoConfig } from 'expo/config';

import { APP_NAME, copy } from './src/copy/es-MX.ts';

// El nombre visible sale de APP_NAME (CLAUDE.md §3, regla 11); no lo escriba aquí a mano.
const config: ExpoConfig = {
  name: APP_NAME,
  slug: 'corazon-chilango',
  version: '0.5.0', // P22 (se compila al inicio de P23)
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'mx.corazonchilango.app',
  },
  android: {
    // P17 (decisión del equipo, 26/11): APK para la red local.
    package: 'mx.corazonchilango.app',
    versionCode: 5, // P22: mayor que el de P21 (4), para instalarlo encima sin borrar nada
    // Solo lo necesario: micrófono (plática por voz) y vibración (aviso del botón de crisis). Internet lo agrega Expo;
    // P19: expo-notifications agrega POST_NOTIFICATIONS (mostrar avisos) y RECEIVE_BOOT_COMPLETED (rehacerlos al
    // reiniciar el teléfono). Sin SCHEDULE_EXACT_ALARM: Android puede retrasar el aviso unos minutos (#45: se queda
    // así en P20; se revisa en P21).
    permissions: ['android.permission.RECORD_AUDIO', 'android.permission.VIBRATE'],
    blockedPermissions: [
      // P21: expo-secure-store los trae para guardar con huella o rostro; la sesión no los usa.
      'android.permission.USE_BIOMETRIC',
      'android.permission.USE_FINGERPRINT',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      // P19: expo-notifications trae lo de las notificaciones push (Firebase) y los contadores sobre el ícono de
      // varias marcas. Solo usamos avisos locales, sin contador: no hacen falta.
      'com.google.android.c2dm.permission.RECEIVE',
      'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
      'android.permission.READ_APP_BADGE',
      'com.anddoes.launcher.permission.UPDATE_COUNT',
      'com.android.launcher.permission.INSTALL_SHORTCUT',
      'com.android.launcher.permission.READ_SETTINGS',
      'com.android.launcher.permission.UNINSTALL_SHORTCUT',
      'com.android.launcher.permission.WRITE_SETTINGS',
      'com.htc.launcher.permission.READ_SETTINGS',
      'com.htc.launcher.permission.UPDATE_SHORTCUT',
      'com.huawei.android.launcher.permission.CHANGE_BADGE',
      'com.huawei.android.launcher.permission.READ_SETTINGS',
      'com.huawei.android.launcher.permission.WRITE_SETTINGS',
      'com.majeur.launcher.permission.UPDATE_BADGE',
      'com.oppo.launcher.permission.READ_SETTINGS',
      'com.oppo.launcher.permission.WRITE_SETTINGS',
      'com.sec.android.provider.badge.permission.READ',
      'com.sec.android.provider.badge.permission.WRITE',
      'com.sonyericsson.home.permission.BROADCAST_BADGE',
      'com.sonymobile.home.permission.PROVIDER_INSERT_BADGE',
      'me.everything.badger.permission.BADGE_COUNT_READ',
      'me.everything.badger.permission.BADGE_COUNT_WRITE',
    ],
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-asset',
    'expo-font',
    // P15: micrófono para la plática por voz (Android: RECORD_AUDIO; iOS: el texto de la pregunta del sistema).
    // Sin reproducción en segundo plano: Cochi solo habla con la app abierta (evita los permisos de servicio en
    // primer plano que expo-audio agrega por omisión).
    ['expo-audio', { microphonePermission: copy.conversacion.microfono.permisoSistema, enableBackgroundPlayback: false }],
    // P17: en la red local la API va por HTTP sin cifrar; Android lo bloquea si no se permite (solo datos ficticios).
    ['expo-build-properties', { android: { usesCleartextTraffic: true } }],
    // P19: aviso local a la hora de cada medicamento. Ícono monocromo (Android lo pinta en la barra) y color del tema.
    ['expo-notifications', { icon: './assets/android-icon-monochrome.png', color: '#006A6F' }],
    // P21: la sesión del modo real (solo el token) en el almacenamiento cifrado del teléfono; el plugin la saca de los
    // respaldos automáticos de Android (no se puede restaurar en otro teléfono).
    'expo-secure-store',
  ],
};

export default config;

import type { ExpoConfig } from 'expo/config';

import { APP_NAME, copy } from './src/copy/es-MX.ts';

// El nombre visible sale de APP_NAME (CLAUDE.md §3, regla 11); no lo escriba aquí a mano.
const config: ExpoConfig = {
  name: APP_NAME,
  slug: 'corazon-chilango',
  version: '0.1.0',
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
    versionCode: 1,
    // Solo lo necesario: micrófono (plática por voz) y vibración (aviso del botón de crisis). Internet lo agrega Expo.
    permissions: ['android.permission.RECORD_AUDIO', 'android.permission.VIBRATE'],
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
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
  ],
};

export default config;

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
  },
  android: {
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
    ['expo-audio', { microphonePermission: copy.conversacion.microfono.permisoSistema }],
  ],
};

export default config;

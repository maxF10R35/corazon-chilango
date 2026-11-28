/** Simulacros comunes de las pruebas: áreas seguras sin dispositivo y la voz sin motor de lectura real. */
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
// Almacenamiento del teléfono (P17: solo la dirección del servidor).
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
// Sesión del modo real (P21): el token, en el almacenamiento cifrado simulado.
jest.mock('expo-secure-store', () => require('./__tests__/secureStoreFalso'));
// Micrófono simulado (P15): cada prueba decide el permiso y lo que «se oye» (__tests__/expoAudioFalso.ts).
jest.mock('expo-audio', () => require('./__tests__/expoAudioFalso'));
// Avisos de medicamentos (P19): se registran los programados, sin sistema de avisos real.
jest.mock('expo-notifications', () => require('./__tests__/notificacionesFalsas'));
// Teclado (P20): componentes de react-native-keyboard-controller sin el módulo nativo.
jest.mock('react-native-keyboard-controller', () => require('react-native-keyboard-controller/jest'));
jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(() => Promise.resolve()),
  // Una voz en español del propio aparato (P10: solo se usan voces locales).
  getAvailableVoicesAsync: jest.fn(async () => [{ identifier: 'es-mx-local', language: 'es-MX', localService: true }]),
}));

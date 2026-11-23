/** Simulacros comunes de las pruebas: áreas seguras sin dispositivo y la voz sin motor de lectura real. */
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(() => Promise.resolve()),
  // Una voz en español del propio aparato (P10: solo se usan voces locales).
  getAvailableVoicesAsync: jest.fn(async () => [{ identifier: 'es-mx-local', language: 'es-MX', localService: true }]),
}));

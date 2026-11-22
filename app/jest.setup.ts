/** Simulacros comunes de las pruebas: áreas seguras sin dispositivo y la voz sin motor de lectura. */
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(() => Promise.resolve()),
  getAvailableVoicesAsync: jest.fn(async () => []),
}));

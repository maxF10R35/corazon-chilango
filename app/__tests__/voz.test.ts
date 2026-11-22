import * as Speech from 'expo-speech';

import { elegirVozDe, hablar, prepararVoz } from '../src/voz/voz';
import { reconocedor } from '../src/voz/reconocimiento';

const voz = (identifier: string, language: string) => ({ identifier, language });

test('prefiere una voz de México, luego de Estados Unidos, luego cualquier español', () => {
  expect(elegirVozDe([voz('en', 'en-US'), voz('es', 'es-ES'), voz('mx', 'es_MX'), voz('us', 'es-US')])).toBe('mx');
  expect(elegirVozDe([voz('es', 'es-ES'), voz('us', 'es-US')])).toBe('us');
  expect(elegirVozDe([voz('en', 'en-US'), voz('es', 'es-ES')])).toBe('es');
  expect(elegirVozDe([voz('en', 'en-US')])).toBeUndefined();
});

test('habla con la voz elegida en español de México y corta lo anterior', async () => {
  (Speech.getAvailableVoicesAsync as jest.Mock).mockResolvedValueOnce([voz('mx', 'es-MX')]);
  await prepararVoz();
  hablar('Hola, Carmen');
  expect(Speech.stop).toHaveBeenCalled();
  expect(Speech.speak).toHaveBeenLastCalledWith('Hola, Carmen', expect.objectContaining({ language: 'es-MX', voice: 'mx' }));
});

test('el reconocimiento de voz todavía no está disponible (TODO de P07)', async () => {
  await expect(reconocedor.disponible()).resolves.toBe(false);
});

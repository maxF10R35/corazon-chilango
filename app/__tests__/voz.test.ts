import * as Speech from 'expo-speech';

import { elegirVozDe, hablar, prepararVoz } from '../src/voz/voz';
import { reconocedor } from '../src/voz/reconocimiento';

const voz = (identifier: string, language: string, localService?: boolean) => ({ identifier, language, localService });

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

test('solo voces del aparato: descarta las de red del navegador y las «network» de Android (P10)', () => {
  const redMx = voz('Google español de México', 'es-MX', false);
  expect(elegirVozDe([redMx, voz('Sabina', 'es-MX', true)])).toBe('Sabina');
  expect(elegirVozDe([redMx, voz('es-us-x-sfb-network', 'es-US'), voz('es-es-x-eea-local', 'es-ES')])).toBe('es-es-x-eea-local');
  expect(elegirVozDe([redMx, voz('es-mx-x-loc-network', 'es-MX')])).toBeUndefined();
});

describe('sin voz en español en el aparato', () => {
  function cargar() {
    let modulo!: typeof import('../src/voz/voz');
    jest.isolateModules(() => {
      modulo = require('../src/voz/voz');
    });
    return modulo;
  }

  test('Cochi no lee en voz alta (no se usa una voz de red) y avisa que terminó', async () => {
    (Speech.getAvailableVoicesAsync as jest.Mock).mockResolvedValueOnce([voz('Google español', 'es-US', false)]);
    const { hablar, prepararVoz, estadoDeVoz } = cargar();
    await prepararVoz();
    expect(estadoDeVoz()).toBe('sin_voz');
    (Speech.speak as jest.Mock).mockClear();
    const alTerminar = jest.fn();
    hablar('¡Buenos días, Carmen!', alTerminar);
    await Promise.resolve();
    expect(Speech.speak).not.toHaveBeenCalled();
    expect(alTerminar).toHaveBeenCalled();
  });

  test('si se pide hablar antes de buscar la voz, primero la busca', async () => {
    (Speech.getAvailableVoicesAsync as jest.Mock).mockResolvedValueOnce([voz('Paulina', 'es-MX', true)]);
    const { hablar, estadoDeVoz } = cargar();
    expect(estadoDeVoz()).toBe('pendiente');
    (Speech.speak as jest.Mock).mockClear();
    hablar('Hola');
    await new Promise(r => setTimeout(r, 0));
    expect(Speech.speak).toHaveBeenLastCalledWith('Hola', expect.objectContaining({ voice: 'Paulina' }));
    expect(estadoDeVoz()).toBe('con_voz');
  });

  test('si no se pueden leer las voces, tampoco se habla', async () => {
    (Speech.getAvailableVoicesAsync as jest.Mock).mockRejectedValueOnce(new Error('sin voces'));
    const { prepararVoz, estadoDeVoz } = cargar();
    await prepararVoz();
    expect(estadoDeVoz()).toBe('sin_voz');
  });
});

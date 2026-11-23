/**
 * P10 (auditoría de privacidad): en un aparato sin voz en español propia, Cochi no lee en voz alta con una voz de
 * red; «Escuchar» no aparece y la plática y la configuración lo dicen.
 */
import { render, screen, userEvent } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import { AccessibilityInfo } from 'react-native';

import type { UsuarioDemo } from '../src/api/client';
import { BotonEscuchar } from '../src/components/BotonEscuchar';
import { ASSISTANT_NAME, copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { prepararVoz } from '../src/voz/voz';
import { crearApiFalsa, persona } from './apiFalsa';

const AVISO = formatear(copy.escuchar.sinVozLocal, { asistente: ASSISTANT_NAME });
const CARMEN: UsuarioDemo = { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen' };

beforeAll(async () => {
  (Speech.getAvailableVoicesAsync as jest.Mock).mockResolvedValueOnce([
    { identifier: 'Google español de Estados Unidos', language: 'es-US', localService: false },
    { identifier: 'Samantha', language: 'en-US', localService: true },
  ]);
  await prepararVoz();
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

test('«Escuchar» no aparece si no hay voz en español en el aparato', async () => {
  await render(<BotonEscuchar texto="Hola, Carmen" tema="saludo" />);
  expect(screen.queryByLabelText(formatear(copy.escuchar.etiqueta, { tema: 'saludo' }))).toBeNull();
});

test('en la plática, el aviso reemplaza al interruptor de voz y Cochi no habla', async () => {
  crearApiFalsa(persona('P-0012', 'Carmen', ['compartir_familiar']));
  await render(
    <ProveedorSesion usuarioInicial={CARMEN}>
      <Navegacion />
    </ProveedorSesion>,
  );
  const u = userEvent.setup();
  await u.press(await screen.findByLabelText(formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })));
  expect(await screen.findByText(AVISO)).toBeOnTheScreen();
  expect(screen.queryByLabelText(formatear(copy.conversacion.vozDeCochi, { asistente: ASSISTANT_NAME }))).toBeNull();
  expect(Speech.speak).not.toHaveBeenCalled();
});

test('en la configuración con Cochi también lo dice', async () => {
  crearApiFalsa(persona('P-0044', 'Chelo', [], { configuracion_pendiente: true }));
  await render(
    <ProveedorSesion usuarioInicial={{ id: 'P-0044', rol: 'persona_mayor', etiqueta: 'Doña Chelo' }}>
      <Navegacion />
    </ProveedorSesion>,
  );
  expect(await screen.findByText(AVISO)).toBeOnTheScreen();
  expect(Speech.speak).not.toHaveBeenCalled();
});

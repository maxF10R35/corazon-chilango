import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { AccessibilityInfo, Vibration } from 'react-native';

import { api as cliente, type UsuarioDemo } from '../src/api/client';
import { ASSISTANT_NAME, copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { elegirVozDeCochi } from '../src/voz/voz';
import { crearApiFalsa, persona, type VozSimulada } from './apiFalsa';
import { microfono, reproductores } from './expoAudioFalso';

const t = copy.conversacion;
const CARMEN: UsuarioDemo = { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen' };
const SALUDO = '¡Hola, Carmen! ¿Cómo amaneció?';
const RESPUESTA = 'Qué gusto platicar con usted.';
const ULTIMO = formatear(copy.escuchar.etiqueta, { tema: formatear(t.ultimoDeCochi, { asistente: ASSISTANT_NAME }) });

function preparar(voz: Partial<VozSimulada> = {}) {
  const datos = persona('P-0012', 'Carmen', ['compartir_familiar']);
  Object.assign(datos.voz, { voz_a_texto: true, voz_de_cochi: true }, voz);
  return crearApiFalsa(datos);
}

async function abrirPlatica() {
  await render(
    <ProveedorSesion usuarioInicial={CARMEN}>
      <Navegacion />
    </ProveedorSesion>,
  );
  const u = userEvent.setup();
  await u.press(await screen.findByLabelText(formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })));
  await screen.findByLabelText(formatear(t.burbujaCochi, { asistente: ASSISTANT_NAME, texto: SALUDO }));
  return u;
}

const pedidas = (api: ReturnType<typeof crearApiFalsa>) => api.llamadas.filter(l => l.ruta === '/voz/cochi');

beforeEach(() => {
  jest.clearAllMocks();
  microfono.reiniciar();
  elegirVozDeCochi('dora'); // la de omisión: la elección vive en memoria entre pruebas
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
});

test('con la voz del servidor, Cochi saluda con ella y no con la del aparato', async () => {
  const api = preparar();
  await abrirPlatica();
  await waitFor(() => expect(createAudioPlayer).toHaveBeenCalledTimes(1));
  expect(pedidas(api)[0].cuerpo).toEqual({ texto: SALUDO, voz: 'dora' });
  expect(reproductores[0].uri).toBe(`${cliente.url}/voz/audio/token-1`);
  expect(reproductores[0].play).toHaveBeenCalled();
  expect(Speech.speak).not.toHaveBeenCalledWith(SALUDO, expect.anything());
});

test('cada respuesta suena con la voz del servidor y la anterior se calla', async () => {
  preparar();
  const u = await abrirPlatica();
  await waitFor(() => expect(reproductores).toHaveLength(1));
  await u.type(screen.getByLabelText(t.escribir), 'Hoy hace frío');
  await u.press(screen.getByLabelText(t.enviar));
  await waitFor(() => expect(reproductores).toHaveLength(2));
  expect(reproductores[0].remove).toHaveBeenCalled(); // el saludo dejó de sonar
  expect(reproductores[1].play).toHaveBeenCalled();
});

test('si la voz del servidor no responde, usa la del aparato para el resto de la plática', async () => {
  const api = preparar({ falla_cochi: true });
  const u = await abrirPlatica();
  await waitFor(() => expect(Speech.speak).toHaveBeenCalledWith(SALUDO, expect.objectContaining({ language: 'es-MX' })));
  await u.type(screen.getByLabelText(t.escribir), 'Hoy hace frío');
  await u.press(screen.getByLabelText(t.enviar));
  await waitFor(() => expect(Speech.speak).toHaveBeenLastCalledWith(RESPUESTA, expect.anything()));
  expect(pedidas(api)).toHaveLength(1); // no lo vuelve a intentar en cada frase
  expect(createAudioPlayer).not.toHaveBeenCalled();
});

test('si el audio no puede sonar, esa frase la dice la voz del aparato', async () => {
  preparar();
  await abrirPlatica();
  await waitFor(() => expect(reproductores).toHaveLength(1));
  await act(async () => reproductores[0].fallar());
  expect(Speech.speak).toHaveBeenCalledWith(SALUDO, expect.anything());
});

test('«Escuchar» vuelve a su estado cuando termina el audio del servidor', async () => {
  preparar();
  const u = await abrirPlatica();
  await waitFor(() => expect(reproductores).toHaveLength(1));
  await u.press(screen.getByLabelText(ULTIMO));
  expect(screen.getByLabelText(copy.escuchar.etiquetaDetener)).toBeOnTheScreen();
  await waitFor(() => expect(reproductores).toHaveLength(2));
  await act(async () => reproductores[1].terminar());
  expect(await screen.findByLabelText(ULTIMO)).toBeOnTheScreen();
});

test('al tocar «Toque y hable», la voz de Cochi se calla para no quedar en la grabación', async () => {
  preparar();
  microfono.permiso = { granted: true, canAskAgain: true };
  const u = await abrirPlatica();
  await waitFor(() => expect(reproductores).toHaveLength(1));
  await u.press(screen.getByLabelText(formatear(t.microfono.hablarEtiqueta, { asistente: ASSISTANT_NAME })));
  await screen.findByLabelText(t.microfono.escuchandoEtiqueta);
  expect(reproductores[0].pause).toHaveBeenCalled();
  expect(reproductores[0].remove).toHaveBeenCalled();
});

test('con «Voz de Cochi» apagada no se pide la voz al servidor', async () => {
  const api = preparar();
  const u = await abrirPlatica();
  await waitFor(() => expect(pedidas(api)).toHaveLength(1));
  await u.press(screen.getByLabelText(formatear(t.vozDeCochi, { asistente: ASSISTANT_NAME })));
  await u.type(screen.getByLabelText(t.escribir), 'Hoy hace frío');
  await u.press(screen.getByLabelText(t.enviar));
  expect(await screen.findByText(RESPUESTA)).toBeOnTheScreen();
  expect(pedidas(api)).toHaveLength(1);
});

test('sin el servicio de voz no se ofrece el micrófono: queda el estado de antes', async () => {
  preparar({ voz_a_texto: false, voz_de_cochi: false });
  await abrirPlatica();
  await waitFor(() =>
    expect(screen.queryByLabelText(formatear(t.microfono.hablarEtiqueta, { asistente: ASSISTANT_NAME }))).toBeNull(),
  );
  expect(screen.getAllByText(copy.platicar.estados.lista).length).toBeGreaterThan(0);
});

test('una respuesta larga suena por oraciones: la primera enseguida y la siguiente se pide mientras suena', async () => {
  const LARGA = [
    'Qué bonito que fue al mercado esta mañana.',
    'Las margaritas le van a alegrar mucho la casa.',
    '¿Cuántas plantas tiene en su patio?',
  ];
  const datos = persona('P-0012', 'Carmen', ['compartir_familiar']);
  Object.assign(datos.voz, { voz_a_texto: true, voz_de_cochi: true });
  datos.platica.responder = () => ({ respuesta: LARGA.join(' ') });
  const api = crearApiFalsa(datos);
  const u = await abrirPlatica();
  await waitFor(() => expect(reproductores).toHaveLength(1)); // el saludo
  await u.type(screen.getByLabelText(t.escribir), 'Fui al mercado y compré margaritas');
  await u.press(screen.getByLabelText(t.enviar));
  await waitFor(() => expect(reproductores).toHaveLength(2)); // ya suena la primera oración
  const textos = () => pedidas(api).slice(1).map(l => (l.cuerpo as { texto: string }).texto);
  await waitFor(() => expect(textos()).toEqual([LARGA[0], LARGA[1]])); // la segunda se pidió mientras suena la primera
  await act(async () => reproductores[1].terminar());
  await waitFor(() => expect(reproductores).toHaveLength(3));
  await waitFor(() => expect(textos()).toEqual(LARGA));
  await act(async () => reproductores[2].terminar());
  await waitFor(() => expect(reproductores).toHaveLength(4));
  expect(reproductores[3].play).toHaveBeenCalled();
});

test('si se calla a Cochi a media respuesta, ya no suenan las oraciones que faltaban', async () => {
  const datos = persona('P-0012', 'Carmen', ['compartir_familiar']);
  Object.assign(datos.voz, { voz_a_texto: true, voz_de_cochi: true });
  datos.platica.responder = () => ({ respuesta: 'Qué bonito que fue al mercado esta mañana. Las margaritas le van a alegrar mucho la casa.' });
  crearApiFalsa(datos);
  microfono.permiso = { granted: true, canAskAgain: true };
  const u = await abrirPlatica();
  await waitFor(() => expect(reproductores).toHaveLength(1));
  await u.type(screen.getByLabelText(t.escribir), 'Fui al mercado');
  await u.press(screen.getByLabelText(t.enviar));
  await waitFor(() => expect(reproductores).toHaveLength(2));
  await u.press(screen.getByLabelText(formatear(t.microfono.hablarEtiqueta, { asistente: ASSISTANT_NAME }))); // calla a Cochi
  await screen.findByLabelText(t.microfono.escuchandoEtiqueta);
  expect(reproductores[1].remove).toHaveBeenCalled();
  await act(async () => reproductores[1].terminar()); // aunque el audio avisara que terminó
  expect(reproductores).toHaveLength(2);
});

describe('elegir la voz de Cochi en Ajustes', () => {
  const v = copy.ajustes.vozCochi;
  const MUESTRA = formatear(v.muestra, { asistente: ASSISTANT_NAME });

  async function abrirAjustes() {
    await render(
      <ProveedorSesion usuarioInicial={CARMEN}>
        <Navegacion />
      </ProveedorSesion>,
    );
    const u = userEvent.setup();
    await u.press(await screen.findByLabelText(copy.navegacion.ajustes));
    return u;
  }

  test('mujer por omisión; al elegir «hombre» Cochi lo dice con esa voz y la plática la usa', async () => {
    const api = preparar();
    const u = await abrirAjustes();
    expect(await screen.findByText(formatear(v.titulo, { asistente: ASSISTANT_NAME }))).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: v.voces.dora })).toBeChecked();
    await u.press(screen.getByRole('radio', { name: v.voces.alex }));
    expect(screen.getByRole('radio', { name: v.voces.alex })).toBeChecked();
    await waitFor(() => expect(pedidas(api).at(-1)?.cuerpo).toEqual({ texto: MUESTRA, voz: 'alex' }));
    // De vuelta en la plática, Cochi saluda con la voz elegida.
    await u.press(screen.getByLabelText(copy.navegacion.platicar));
    await u.press(await screen.findByLabelText(formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })));
    await waitFor(() => expect(pedidas(api).at(-1)?.cuerpo).toEqual({ texto: SALUDO, voz: 'alex' }));
  });

  test('con la voz del aparato no hay qué elegir: la tarjeta no aparece', async () => {
    preparar({ voz_de_cochi: false });
    await abrirAjustes();
    expect(await screen.findByLabelText(copy.ajustes.borrarHistorial)).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByText(formatear(v.titulo, { asistente: ASSISTANT_NAME }))).toBeNull());
  });
});

import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import * as Speech from 'expo-speech';
import { AccessibilityInfo, Vibration } from 'react-native';

import type { UsuarioDemo } from '../src/api/client';
import { ASSISTANT_NAME, copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { AJUSTES_GRABACION } from '../src/voz/silencio';
import { LO_QUE_SE_OYO, crearApiFalsa, persona, type Platica } from './apiFalsa';
import { microfono } from './expoAudioFalso';

const t = copy.conversacion;
const m = copy.conversacion.microfono;
const CARMEN: UsuarioDemo = { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen' };
const SALUDO = '¡Hola, Carmen! ¿Cómo amaneció?';
const HABLAR = formatear(m.hablarEtiqueta, { asistente: ASSISTANT_NAME });

const globo = (de: 'cochi' | 'persona', texto: string) =>
  screen.findByLabelText(
    de === 'cochi' ? formatear(t.burbujaCochi, { asistente: ASSISTANT_NAME, texto }) : formatear(t.burbujaPersona, { texto }),
  );

function preparar(platica: Partial<Platica> = {}) {
  const datos = persona('P-0012', 'Carmen', ['compartir_familiar', 'aviso_en_crisis']);
  Object.assign(datos.platica, platica);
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
  await globo('cochi', SALUDO);
  return u;
}

/** Toca «Toque y hable» con el permiso ya dado y espera a que diga «Escuchando». */
async function empezarAHablar(u: ReturnType<typeof userEvent.setup>) {
  await u.press(screen.getByLabelText(HABLAR));
  expect(await screen.findByLabelText(m.escuchandoEtiqueta)).toBeOnTheScreen();
}

const turnosDeVoz = (api: ReturnType<typeof crearApiFalsa>) => api.llamadas.filter(l => l.ruta.endsWith('/turno-voz'));

beforeEach(() => {
  jest.clearAllMocks();
  microfono.reiniciar();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
});

describe('la primera vez', () => {
  test('explica para qué es el micrófono antes de pedirlo; luego escucha y lo entendido aparece en su burbuja', async () => {
    const api = preparar();
    const u = await abrirPlatica();
    await u.press(screen.getByLabelText(HABLAR));
    expect(await screen.findByText(m.antes)).toBeOnTheScreen();
    expect(requestRecordingPermissionsAsync).not.toHaveBeenCalled(); // primero la explicación de la app
    await u.press(screen.getByRole('button', { name: m.usar }));
    expect(requestRecordingPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(m.escuchando)).toBeOnTheScreen();
    expect(Speech.stop).toHaveBeenCalled(); // la voz de Cochi se calla para no quedar en la grabación

    await act(async () => {
      microfono.decir(2000);
      microfono.callarse(AJUSTES_GRABACION.silencioMs);
    });
    expect(await globo('persona', LO_QUE_SE_OYO)).toBeOnTheScreen();
    expect(await globo('cochi', 'Qué gusto platicar con usted.')).toBeOnTheScreen();
    expect(microfono.abierto).toBe(false);
    const [voz] = turnosDeVoz(api);
    expect(voz.cuerpo).toEqual({ tipo: 'audio/wav', bytes: 44 + 2 * 16000 * (2000 + AJUSTES_GRABACION.silencioMs) / 1000 });
    expect(screen.getByLabelText(HABLAR)).toBeOnTheScreen(); // lista para el siguiente turno
  });

  test('«Ahora no» deja la plática como estaba: no pide el permiso ni abre el micrófono', async () => {
    preparar();
    const u = await abrirPlatica();
    await u.press(screen.getByLabelText(HABLAR));
    await u.press(await screen.findByRole('button', { name: m.ahoraNo }));
    expect(requestRecordingPermissionsAsync).not.toHaveBeenCalled();
    expect(microfono.abierto).toBe(false);
    expect(screen.getByLabelText(t.escribir)).toBeOnTheScreen();
  });

  test('si el sistema no da el permiso, lo dice y se puede escribir', async () => {
    preparar();
    microfono.concedeAlPedir = false;
    const u = await abrirPlatica();
    await u.press(screen.getByLabelText(HABLAR));
    await u.press(await screen.findByRole('button', { name: m.usar }));
    expect(await screen.findByText(m.sinPermiso)).toBeOnTheScreen();
    expect(microfono.abierto).toBe(false);
  });
});

describe('con el permiso dado', () => {
  beforeEach(() => {
    microfono.permiso = { granted: true, canAskAgain: true };
  });

  test('ya no explica: abre el micrófono al tocar', async () => {
    preparar();
    const u = await abrirPlatica();
    await empezarAHablar(u);
    expect(screen.queryByText(m.antes)).toBeNull();
    expect(getRecordingPermissionsAsync).toHaveBeenCalled();
  });

  test('tocar otra vez termina sin esperar el silencio', async () => {
    const api = preparar();
    const u = await abrirPlatica();
    await empezarAHablar(u);
    await act(async () => microfono.decir(1500));
    await u.press(screen.getByLabelText(m.escuchandoEtiqueta));
    expect(await globo('persona', LO_QUE_SE_OYO)).toBeOnTheScreen();
    expect(turnosDeVoz(api)[0].cuerpo).toEqual({ tipo: 'audio/wav', bytes: 44 + 2 * 16000 * 1.5 });
  });

  test('una pausa corta para pensar no corta la grabación', async () => {
    const api = preparar();
    const u = await abrirPlatica();
    await empezarAHablar(u);
    await act(async () => {
      microfono.decir(1000);
      microfono.callarse(3000);
      microfono.decir(1000);
    });
    expect(microfono.abierto).toBe(true);
    expect(turnosDeVoz(api)).toHaveLength(0);
    await act(async () => microfono.callarse(AJUSTES_GRABACION.silencioMs));
    await waitFor(() => expect(turnosDeVoz(api)).toHaveLength(1));
  });

  test('si habla sin parar, la grabación termina sola al minuto', async () => {
    const api = preparar();
    const u = await abrirPlatica();
    await empezarAHablar(u);
    await act(async () => microfono.decir(AJUSTES_GRABACION.maximoMs + 5000));
    await waitFor(() => expect(turnosDeVoz(api)).toHaveLength(1));
    expect(turnosDeVoz(api)[0].cuerpo).toEqual({ tipo: 'audio/wav', bytes: 44 + 2 * 16000 * 60 });
  });

  test('mientras escucha no se pueden mandar frases ni texto, ni terminar la plática', async () => {
    preparar();
    const u = await abrirPlatica();
    await empezarAHablar(u);
    expect(screen.getByLabelText(t.enviar)).toBeDisabled();
    expect(screen.getByRole('button', { name: t.terminar })).toBeDisabled();
  });

  test('una frase de crisis dicha por voz sigue el protocolo: aparece el botón de crisis', async () => {
    const CRISIS = 'Gracias por decírmelo. Ya avisé a Lucía. Abajo tiene un botón grande que dice «Hablar con alguien ahora».';
    preparar({
      oir: () => 'A veces quisiera ya no estar',
      responder: () => ({ respuesta: CRISIS, modo_crisis: true, nivel_crisis: 'alta' }),
    });
    const u = await abrirPlatica();
    await empezarAHablar(u);
    await act(async () => {
      microfono.decir(2000);
      microfono.callarse(AJUSTES_GRABACION.silencioMs);
    });
    expect(await screen.findByText(CRISIS)).toBeOnTheScreen();
    expect(screen.getByLabelText(copy.crisis.etiqueta)).toBeOnTheScreen();
    expect(Vibration.vibrate).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(HABLAR)).toBeOnTheScreen(); // en crisis puede seguir hablando
  });

  test.each([
    ['sin_voz', 422, m.errores.sin_voz],
    ['audio_invalido', 400, m.errores.audio_invalido],
    ['voz_no_disponible', 503, m.errores.voz_no_disponible],
  ])('si la API responde «%s», lo dice con sus palabras y la plática sigue', async (motivo, codigo, mensaje) => {
    const api = preparar({ oir: () => ({ codigo, motivo }) });
    const u = await abrirPlatica();
    await empezarAHablar(u);
    await act(async () => {
      microfono.decir(1000);
      microfono.callarse(AJUSTES_GRABACION.silencioMs);
    });
    expect(await screen.findByText(mensaje)).toBeOnTheScreen();
    expect(screen.queryByText('texto del servidor que la app no muestra')).toBeNull();
    // Puede seguir por escrito.
    await u.type(screen.getByLabelText(t.escribir), 'Hoy hace frío');
    await u.press(screen.getByLabelText(t.enviar));
    expect(await globo('cochi', 'Qué gusto platicar con usted.')).toBeOnTheScreen();
    expect(api.llamadas.filter(l => l.ruta.endsWith('/turno'))).toHaveLength(1);
  });

  test('si el micrófono no abre, lo dice', async () => {
    preparar();
    microfono.fallaAlAbrir = true;
    const u = await abrirPlatica();
    await u.press(screen.getByLabelText(HABLAR));
    expect(await screen.findByText(m.noAbrio)).toBeOnTheScreen();
  });

  test('al salir de la plática mientras escucha, el micrófono se cierra y no se manda nada', async () => {
    const api = preparar();
    const u = await abrirPlatica();
    await empezarAHablar(u);
    await act(async () => microfono.decir(1000));
    await u.press(screen.getByLabelText(copy.ajustes.volver));
    await waitFor(() => expect(microfono.abierto).toBe(false));
    expect(turnosDeVoz(api)).toHaveLength(0);
  });
});

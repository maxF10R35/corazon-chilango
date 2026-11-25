import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import { AccessibilityInfo, Vibration } from 'react-native';

import type { RespuestaTurno, UsuarioDemo } from '../src/api/client';
import { ASSISTANT_NAME, copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { FRASES, crearApiFalsa, persona } from './apiFalsa';

const t = copy.conversacion;
const CARMEN: UsuarioDemo = { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen' };
const SALUDO = '¡Hola, Carmen! ¿Cómo amaneció?';
const R1 = 'Listo, Carmen: le aviso a Lucía que le gustaría que le llamara. Solo le digo eso, no lo que platicamos.';
const CRISIS = 'Gracias por decírmelo. Ya avisé a Lucía. Abajo tiene un botón grande que dice «Hablar con alguien ahora».';

const globo = (de: 'cochi' | 'persona', texto: string) =>
  screen.getByLabelText(
    de === 'cochi' ? formatear(t.burbujaCochi, { asistente: ASSISTANT_NAME, texto }) : formatear(t.burbujaPersona, { texto }),
  );

function preparar(responder?: (texto: string) => Partial<RespuestaTurno> | Promise<Partial<RespuestaTurno>>) {
  const datos = persona('P-0012', 'Carmen', ['compartir_familiar', 'aviso_en_crisis']);
  if (responder) datos.platica.responder = responder;
  return { datos, api: crearApiFalsa(datos) };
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

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
});

test('Cochi saluda en voz alta y una frase sugerida simula lo que la persona dice', async () => {
  const { api } = preparar();
  const u = await abrirPlatica();
  expect(Speech.speak).toHaveBeenCalledWith(SALUDO, expect.objectContaining({ language: 'es-MX' }));
  await u.press(screen.getByRole('button', { name: FRASES[0] }));
  expect(globo('persona', FRASES[0])).toBeOnTheScreen();
  expect(await screen.findByLabelText(formatear(t.burbujaCochi, { asistente: ASSISTANT_NAME, texto: 'Qué gusto platicar con usted.' }))).toBeOnTheScreen();
  expect(Speech.speak).toHaveBeenLastCalledWith('Qué gusto platicar con usted.', expect.anything());
  expect(api.llamadas.find(l => l.ruta.endsWith('/turno'))?.cuerpo).toEqual({ texto: FRASES[0] });
});

test('también se puede escribir; mientras espera dice «Pensando»', async () => {
  let responder!: () => void;
  preparar(() => new Promise(resuelve => (responder = () => resuelve({ respuesta: 'Le escucho.' }))));
  const u = await abrirPlatica();
  await u.type(screen.getByLabelText(t.escribir), 'Hoy hace frío');
  await u.press(screen.getByLabelText(t.enviar));
  expect(screen.getByText(copy.platicar.estados.pensando)).toBeOnTheScreen(); // el botón del micrófono dice el estado
  responder();
  expect(await screen.findByText('Le escucho.')).toBeOnTheScreen();
  expect(screen.getByLabelText(formatear(t.microfono.hablarEtiqueta, { asistente: ASSISTANT_NAME }))).toBeOnTheScreen();
});

test('R1: Cochi confirma en su respuesta y aparece el banner, que se queda en Platicar (D9)', async () => {
  preparar(() => ({ respuesta: R1, banner: { regla: 'R1', para: 'familiar', nombre: 'Lucía' } }));
  const u = await abrirPlatica();
  await u.press(screen.getByRole('button', { name: FRASES[1] }));
  expect(await screen.findByText(R1)).toBeOnTheScreen();
  const banner = 'Le avisamos a Lucía que le gustaría platicar.';
  expect(screen.getByText(banner)).toBeOnTheScreen();
  await u.press(screen.getByLabelText(copy.ajustes.volver));
  expect(await screen.findByText(banner)).toBeOnTheScreen(); // ya en Platicar
});

test('«Voz de Cochi» apagada: deja de leer sus respuestas', async () => {
  preparar();
  const u = await abrirPlatica();
  await u.press(screen.getByRole('switch', { name: formatear(t.vozDeCochi, { asistente: ASSISTANT_NAME }) }));
  expect(Speech.stop).toHaveBeenCalled();
  (Speech.speak as jest.Mock).mockClear();
  await u.press(screen.getByRole('button', { name: FRASES[0] }));
  await screen.findByText('Qué gusto platicar con usted.');
  expect(Speech.speak).not.toHaveBeenCalled();
});

test('sin consentimiento se avisa arriba que hoy no se guardará nada', async () => {
  const { datos } = preparar();
  datos.platica.inicio = { consentimiento: false };
  await abrirPlatica();
  expect(screen.getByText(t.sinGuardar)).toBeOnTheScreen();
});

test('«Terminar plática» muestra el cierre, el banner de R2 y regresa a Platicar', async () => {
  const { datos, api } = preparar();
  datos.platica.cierre = { banner: { regla: 'R2', para: 'familiar', nombre: 'Lucía' } };
  const u = await abrirPlatica();
  await u.press(screen.getByLabelText(t.terminar));
  expect(await screen.findByText(copy.fijos.cierreSesion)).toBeOnTheScreen();
  expect(screen.getByText('Le avisamos a Lucía para que se comunique con usted.')).toBeOnTheScreen();
  expect(screen.queryByLabelText(t.escribir)).toBeNull();
  await u.press(screen.getByLabelText(t.volver));
  expect(await screen.findByText(copy.platicar.pregunta)).toBeOnTheScreen();
  expect(api.llamadas.filter(l => l.ruta.endsWith('/terminar'))).toHaveLength(1); // no se cierra dos veces
});

test('si sale sin terminar, la plática se cierra sola y al volver empieza otra sin las burbujas anteriores', async () => {
  const { api } = preparar();
  const u = await abrirPlatica();
  await u.press(screen.getByRole('button', { name: FRASES[0] }));
  await screen.findByText('Qué gusto platicar con usted.');
  await u.press(screen.getByLabelText(copy.ajustes.volver));
  await waitFor(() => expect(api.llamadas.filter(l => l.ruta === '/sesiones/s1/terminar')).toHaveLength(1));

  await u.press(await screen.findByLabelText(formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })));
  await screen.findByText(SALUDO);
  expect(screen.queryByText(FRASES[0], { exact: true })).toBeOnTheScreen(); // solo como frase sugerida
  expect(screen.queryByLabelText(formatear(t.burbujaPersona, { texto: FRASES[0] }))).toBeNull();
});

test('cuando Cochi espera un sí o un no, aparecen los botones Sí y No', async () => {
  const { api } = preparar(texto =>
    texto === 'Sí' ? { respuesta: 'Listo.' } : { respuesta: '¿Se refiere a Lucía o a Jorge?', esperando_confirmacion: true },
  );
  const u = await abrirPlatica();
  await u.press(screen.getByRole('button', { name: FRASES[1] }));
  await screen.findByText('¿Se refiere a Lucía o a Jorge?');
  await u.press(screen.getByRole('button', { name: copy.comun.si }));
  expect(await screen.findByText('Listo.')).toBeOnTheScreen();
  expect(api.llamadas.filter(l => l.ruta.endsWith('/turno')).at(-1)?.cuerpo).toEqual({ texto: 'Sí' });
  expect(screen.queryByRole('button', { name: copy.comun.no })).toBeNull();
});

test('modo crisis: botón de crisis, sin «Terminar plática» ni frases; el botón se queda en Platicar (D6, D8)', async () => {
  preparar(() => ({ respuesta: CRISIS, modo_crisis: true, nivel_crisis: 'alta' }));
  const u = await abrirPlatica();
  await u.type(screen.getByLabelText(t.escribir), 'Ya no quiero vivir');
  await u.press(screen.getByLabelText(t.enviar));
  expect(await screen.findByText(CRISIS)).toBeOnTheScreen();
  // Un solo botón (Platicar sigue montada debajo) y una sola vibración (D8).
  expect(screen.getAllByLabelText(copy.crisis.etiqueta, { includeHiddenElements: true })).toHaveLength(1);
  expect(Vibration.vibrate).toHaveBeenCalledTimes(1);
  expect(screen.queryByLabelText(t.terminar)).toBeNull();
  expect(screen.queryByLabelText(t.verFrases)).toBeNull(); // en crisis no hay frases sugeridas
  expect(screen.getByLabelText(t.escribir)).toBeOnTheScreen(); // la plática sigue

  await u.type(screen.getByLabelText(t.escribir), 'No sé');
  await u.press(screen.getByLabelText(t.enviar));
  await screen.findAllByText(CRISIS);
  expect(Vibration.vibrate).toHaveBeenCalledTimes(1); // no vuelve a vibrar en cada turno de la crisis

  await u.press(screen.getByLabelText(copy.ajustes.volver));
  expect(await screen.findByLabelText(copy.crisis.etiqueta)).toBeOnTheScreen(); // aunque la API no tenga R4 abierta
  expect(screen.getAllByLabelText(copy.crisis.etiqueta, { includeHiddenElements: true })).toHaveLength(1);
  expect(Vibration.vibrate).toHaveBeenCalledTimes(1);
});

test('si la plática ya no existe (se purgó), lo dice y deja empezar otra', async () => {
  const { api } = preparar();
  const u = await abrirPlatica();
  api.fallar('/sesiones/s1/turno', 404);
  await u.press(screen.getByRole('button', { name: FRASES[0] }));
  expect(await screen.findByText(t.terminada)).toBeOnTheScreen();
  await u.press(screen.getByLabelText(t.otraPlatica));
  expect(await screen.findByText(SALUDO)).toBeOnTheScreen();
  expect(api.llamadas.filter(l => l.ruta === '/sesiones/iniciar')).toHaveLength(2);
});

test('después de cada mensaje las frases se pliegan para que se vea la respuesta, y se pueden volver a abrir', async () => {
  preparar();
  const u = await abrirPlatica();
  await u.press(screen.getByRole('button', { name: FRASES[0] }));
  await screen.findByText('Qué gusto platicar con usted.');
  expect(screen.queryByRole('button', { name: FRASES[1] })).toBeNull();
  await u.press(screen.getByLabelText(t.verFrases));
  expect(screen.getByRole('button', { name: FRASES[1] })).toBeOnTheScreen();
});

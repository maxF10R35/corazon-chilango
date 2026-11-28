import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import type { MedicamentoVista, UsuarioDemo } from '../src/api/client';
import { moverHora } from '../src/components/SelectorHora';
import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { crearApiFalsa, persona } from './apiFalsa';
import { programados, reiniciarNotificaciones, requestPermissionsAsync } from './notificacionesFalsas';

const t = copy.medicamentos;
const CARMEN: UsuarioDemo = { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen' };
const CALCIO: MedicamentoVista = { id: 2, nombre: 'Calcio', hora: '19:30', activo: true, estado: 'activo', propuesto_por: null };
const METFORMINA: MedicamentoVista = { id: 3, nombre: 'Metformina', hora: '14:00', activo: false, estado: 'propuesto', propuesto_por: 'Lucía' };

function carmen(permisos = ['compartir_familiar', 'medicamentos'] as Parameters<typeof persona>[2]) {
  const datos = persona('P-0012', 'Carmen', permisos);
  datos.medicamentos = [{ ...CALCIO }, { ...METFORMINA }];
  return datos;
}

async function abrirMedicamentos() {
  await render(
    <ProveedorSesion usuarioInicial={CARMEN}>
      <Navegacion />
    </ProveedorSesion>,
  );
  const u = userEvent.setup();
  await u.press(await screen.findByLabelText(copy.navegacion.ajustes));
  await u.press(await screen.findByLabelText(copy.ajustes.medicamentos));
  await screen.findByText(t.intro);
  return u;
}

beforeEach(() => {
  jest.clearAllMocks();
  reiniciarNotificaciones('granted');
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

test('lista sus medicamentos y la propuesta de su familiar; el teléfono avisa a la hora con el nombre', async () => {
  crearApiFalsa(carmen());
  await abrirMedicamentos();
  expect(screen.getByText('19:30 · Calcio')).toBeOnTheScreen();
  expect(screen.getByText(formatear(t.propuesta, { familiar: 'Lucía', nombre: 'Metformina', hora: '14:00' }))).toBeOnTheScreen();
  await waitFor(() => expect(programados).toHaveLength(1)); // la propuesta todavía no avisa
  expect(programados[0].content).toEqual({ title: t.notificacion.titulo, body: 'Calcio · 19:30' });
  expect(programados[0].trigger).toMatchObject({ type: 'daily', hour: 19, minute: 30 });
});

test('al confirmar la propuesta queda en sus recordatorios y también avisa', async () => {
  const api = crearApiFalsa(carmen());
  const u = await abrirMedicamentos();
  await u.press(screen.getByLabelText(formatear(t.aceptarEtiqueta, { nombre: 'Metformina' })));
  expect(await screen.findByText(formatear(t.agregado, { nombre: 'Metformina', hora: '14:00' }))).toBeOnTheScreen();
  expect(api.cambios()).toContainEqual({ metodo: 'POST', ruta: '/personas/P-0012/medicamentos/3/confirmar', cuerpo: undefined });
  await waitFor(() => expect(programados.map(p => p.content.body).sort()).toEqual(['Calcio · 19:30', 'Metformina · 14:00']));
});

test('rechazar la propuesta la quita sin preguntar más', async () => {
  const api = crearApiFalsa(carmen());
  const u = await abrirMedicamentos();
  await u.press(screen.getByLabelText(formatear(t.rechazarEtiqueta, { nombre: 'Metformina' })));
  await waitFor(() => expect(screen.queryByText(formatear(t.propuesta, { familiar: 'Lucía', nombre: 'Metformina', hora: '14:00' }))).toBeNull());
  expect(api.cambios()).toContainEqual({ metodo: 'POST', ruta: '/personas/P-0012/medicamentos/3/rechazar', cuerpo: undefined });
});

test('agrega uno con nombre y hora elegida con los botones grandes', async () => {
  const api = crearApiFalsa(carmen());
  const anuncio = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  const u = await abrirMedicamentos();
  await u.press(screen.getByLabelText(t.agregar));
  await u.type(screen.getByLabelText(t.nombre), 'Vitamina D');
  await u.press(screen.getByLabelText(t.masHoraEtiqueta));
  await u.press(screen.getByLabelText(t.masHoraEtiqueta));
  await u.press(screen.getByLabelText(t.masMinutosEtiqueta));
  expect(screen.getByLabelText(t.horaCampo)).toHaveDisplayValue('10:15'); // el campo sigue a los botones (P20)
  expect(anuncio).toHaveBeenLastCalledWith(formatear(t.hora, { hora: '10:15' }));
  await u.press(screen.getByLabelText(t.guardar));
  expect(await screen.findByText(formatear(t.agregado, { nombre: 'Vitamina D', hora: '10:15' }))).toBeOnTheScreen();
  expect(api.cambios()).toContainEqual({ metodo: 'POST', ruta: '/personas/P-0012/medicamentos', cuerpo: { nombre: 'Vitamina D', hora: '10:15' } });
});

test('P20: escribe la hora a mano con números y los dos puntos se ponen solos', async () => {
  const api = crearApiFalsa(carmen());
  const u = await abrirMedicamentos();
  await u.press(screen.getByLabelText(t.agregar));
  await u.type(screen.getByLabelText(t.nombre), 'Vitamina D');
  await u.clear(screen.getByLabelText(t.horaCampo));
  await u.type(screen.getByLabelText(t.horaCampo), '1930');
  expect(screen.getByLabelText(t.horaCampo)).toHaveDisplayValue('19:30');
  await u.press(screen.getByLabelText(t.masMinutosEtiqueta)); // y los botones siguen desde lo escrito
  expect(screen.getByLabelText(t.horaCampo)).toHaveDisplayValue('19:45');
  await u.press(screen.getByLabelText(t.guardar));
  expect(await screen.findByText(formatear(t.agregado, { nombre: 'Vitamina D', hora: '19:45' }))).toBeOnTheScreen();
  expect(api.cambios()).toContainEqual({ metodo: 'POST', ruta: '/personas/P-0012/medicamentos', cuerpo: { nombre: 'Vitamina D', hora: '19:45' } });
});

test('P20: una hora que no existe dice qué corregir y no se guarda', async () => {
  const api = crearApiFalsa(carmen());
  const u = await abrirMedicamentos();
  await u.press(screen.getByLabelText(t.agregar));
  await u.type(screen.getByLabelText(t.nombre), 'Vitamina D');
  await u.clear(screen.getByLabelText(t.horaCampo));
  await u.type(screen.getByLabelText(t.horaCampo), '2575');
  expect(screen.getByText(t.errores.horaNoExiste)).toBeOnTheScreen();
  await u.press(screen.getByLabelText(t.guardar));
  expect(api.cambios().filter(c => c.metodo === 'POST')).toEqual([]);
  await u.clear(screen.getByLabelText(t.horaCampo));
  await u.type(screen.getByLabelText(t.horaCampo), '7');
  expect(screen.getByLabelText(t.horaCampo)).toHaveDisplayValue('07'); // una hora de un dígito
  await u.type(screen.getByLabelText(t.horaCampo), '05');
  expect(screen.queryByText(t.errores.horaNoExiste)).toBeNull();
  await u.press(screen.getByLabelText(t.guardar));
  expect(await screen.findByText(formatear(t.agregado, { nombre: 'Vitamina D', hora: '07:05' }))).toBeOnTheScreen();
});

test('si escribe la dosis, le pide solo el nombre', async () => {
  crearApiFalsa(carmen());
  const u = await abrirMedicamentos();
  await u.press(screen.getByLabelText(t.agregar));
  await u.type(screen.getByLabelText(t.nombre), 'Losartán 50 mg');
  await u.press(screen.getByLabelText(t.guardar));
  expect(await screen.findByText(t.errores.dosis)).toBeOnTheScreen();
});

test('quitar pide confirmación; si dice que no, no cambia nada', async () => {
  const api = crearApiFalsa(carmen());
  const u = await abrirMedicamentos();
  await u.press(screen.getByLabelText(formatear(t.quitarEtiqueta, { nombre: 'Calcio' })));
  await u.press(await screen.findByLabelText(t.confirmarQuitar.cancelar));
  expect(api.cambios().some(c => c.metodo === 'DELETE')).toBe(false);
  await u.press(screen.getByLabelText(formatear(t.quitarEtiqueta, { nombre: 'Calcio' })));
  await u.press(await screen.findByLabelText(t.confirmarQuitar.confirmar));
  await waitFor(() => expect(api.cambios()).toContainEqual({ metodo: 'DELETE', ruta: '/personas/P-0012/medicamentos/2', cuerpo: undefined }));
  await waitFor(() => expect(programados).toHaveLength(0));
});

test('sin el permiso «Recordatorios» se lo dice y no programa avisos', async () => {
  crearApiFalsa(carmen(['compartir_familiar']));
  await abrirMedicamentos();
  expect(screen.getByText(t.sinPermiso)).toBeOnTheScreen();
  expect(screen.getByLabelText(t.irAPermisos)).toBeOnTheScreen();
  expect(programados).toHaveLength(0);
});

test('si el teléfono no ha dado permiso de avisos, explica para qué y lo pide al tocar', async () => {
  reiniciarNotificaciones('undetermined');
  crearApiFalsa(carmen());
  const u = await abrirMedicamentos();
  expect(await screen.findByText(t.avisos.explicacion)).toBeOnTheScreen();
  expect(programados).toHaveLength(0);
  await u.press(screen.getByLabelText(t.avisos.permitir));
  expect(requestPermissionsAsync).toHaveBeenCalled();
  await waitFor(() => expect(programados).toHaveLength(1));
});

test('mover la hora da la vuelta al día', () => {
  expect(moverHora('23:45', 15)).toBe('00:00');
  expect(moverHora('00:00', -60)).toBe('23:00');
  expect(moverHora('08:00', 135)).toBe('10:15');
});

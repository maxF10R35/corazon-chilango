import { render, screen, userEvent } from '@testing-library/react-native';

import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';

const USUARIOS = [
  { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen (persona mayor)' },
  { id: 'P-0044', rol: 'persona_mayor', etiqueta: 'Doña Chelo (persona mayor, primer uso)' },
  { id: 'F-LUCIA', rol: 'familiar', etiqueta: 'Lucía (hija de Carmen)' },
  { id: 'C-COY01', rol: 'coordinacion', etiqueta: 'Coordinación piloto Coyoacán' },
  { id: 'DEMO', rol: 'demo', etiqueta: 'Panel de demo' },
];
const CARMEN = {
  id: 'P-0012',
  nombre: 'Carmen',
  nombre_pila: 'Carmen',
  permisos_activos: ['compartir_familiar'],
  proximo_recordatorio: null,
  pausa_hasta: null,
  configuracion_pendiente: false,
  contacto_dificil: null,
  domicilio_emergencia: null,
};

type Ruta = { estado: number; cuerpo: unknown };
let rutas: Record<string, Ruta | (() => Ruta)>;
const fetchFalso = jest.fn(async (url: string, _opciones?: RequestInit) => {
  const ruta = Object.entries(rutas).find(([sufijo]) => url.endsWith(sufijo))?.[1];
  if (!ruta) throw new TypeError(`sin ruta simulada: ${url}`);
  const { estado, cuerpo } = typeof ruta === 'function' ? ruta() : ruta;
  return { ok: estado < 300, status: estado, json: async () => cuerpo } as Response;
});

beforeEach(() => {
  rutas = {
    '/demo/usuarios': { estado: 200, cuerpo: USUARIOS },
    '/personas/P-0012': { estado: 200, cuerpo: CARMEN },
    '/alertas': { estado: 200, cuerpo: { alertas: [] } },
    '/familiar/personas': {
      estado: 200,
      cuerpo: [
        {
          persona_id: 'P-0012',
          alias: 'Doña Carmen',
          nombre_pila: 'Carmen',
          parentesco: 'hija',
          estado_vinculo: 'autorizado',
          orden: 1,
          principal: true,
          aviso: null,
          telefono: '+52 55 0000 0012',
        },
      ],
    },
    '/health': { estado: 200, cuerpo: { status: 'ok', app: 'Corazón Chilango', modo: 'demo' } },
    '/coordinacion': { estado: 200, cuerpo: { id: 'C-COY01', nombre: 'Coordinación', horario: [], en_horario: true, abre_en: null } },
  };
  fetchFalso.mockClear();
  global.fetch = fetchFalso as unknown as typeof fetch;
});

const t = copy.entrada;
const elegirPerfil = (titulo: string) => screen.getByLabelText(formatear(t.etiquetaElegir, { perfil: titulo }));
const entrarComo = (etiqueta: string) => screen.findByLabelText(formatear(t.entrarComo, { etiqueta }));

async function abrir() {
  await render(
    <ProveedorSesion>
      <Navegacion />
    </ProveedorSesion>,
  );
  return userEvent.setup();
}

test('la persona mayor elige su perfil, entra como Doña Carmen y la saluda la API con su usuario', async () => {
  const usuario = await abrir();
  expect(screen.getByText(t.tituloPerfil)).toBeOnTheScreen();
  await usuario.press(elegirPerfil(t.perfiles.persona_mayor.titulo));

  expect(screen.getByText(t.simulado)).toBeOnTheScreen();
  expect(screen.getByText(t.telefonoEjemplo)).toBeOnTheScreen();
  await usuario.press(await entrarComo('Doña Carmen (persona mayor)'));
  expect(screen.queryByLabelText(formatear(t.entrarComo, { etiqueta: 'Lucía (hija de Carmen)' }))).toBeNull();

  expect(await screen.findByText('¡Hola, Carmen!')).toBeOnTheScreen();
  const [, opciones] = fetchFalso.mock.calls.find(([url]) => url.endsWith('/personas/P-0012'))!;
  expect((opciones?.headers as Record<string, string>)['X-Demo-User']).toBe('P-0012');
  expect(screen.getByLabelText(copy.sos.etiqueta)).toBeOnTheScreen();
});

test('la lista de usuarios de prueba solo muestra los del perfil elegido', async () => {
  const usuario = await abrir();
  await usuario.press(elegirPerfil(t.perfiles.persona_mayor.titulo));
  await entrarComo('Doña Carmen (persona mayor)');
  expect(screen.getByLabelText(formatear(t.entrarComo, { etiqueta: 'Doña Chelo (persona mayor, primer uso)' }))).toBeOnTheScreen();
  for (const otro of ['Lucía (hija de Carmen)', 'Coordinación piloto Coyoacán', 'Panel de demo']) {
    expect(screen.queryByLabelText(formatear(t.entrarComo, { etiqueta: otro }))).toBeNull();
  }
  await usuario.press(screen.getByLabelText(t.cambiarPerfil));
  expect(screen.getByText(t.tituloPerfil)).toBeOnTheScreen();
});

test('cambiar de usuario desde Ajustes regresa a la entrada', async () => {
  const usuario = await abrir();
  await usuario.press(elegirPerfil(t.perfiles.persona_mayor.titulo));
  await usuario.press(await entrarComo('Doña Carmen (persona mayor)'));
  await screen.findByText('¡Hola, Carmen!');
  await usuario.press(screen.getByLabelText(copy.navegacion.ajustes));
  expect(screen.getByText(formatear(copy.cuenta.usuarioActual, { etiqueta: 'Doña Carmen (persona mayor)' }))).toBeOnTheScreen();
  await usuario.press(screen.getByLabelText(copy.cuenta.cambiarUsuario));
  expect(screen.getByText(t.tituloPerfil)).toBeOnTheScreen();
});

test('el familiar entra a sus alertas, sin SOS en el encabezado', async () => {
  const usuario = await abrir();
  await usuario.press(elegirPerfil(t.perfiles.familiar.titulo));
  await usuario.press(await entrarComo('Lucía (hija de Carmen)'));
  expect(await screen.findByLabelText(copy.navegacion.panelFamiliar)).toBeOnTheScreen(); // es la principal de Carmen
  expect(screen.queryByLabelText(copy.sos.etiqueta)).toBeNull();
});

test('la pestaña activa no se distingue solo por el color: lleva una barra y letra más gruesa (P10, WCAG 1.4.1)', async () => {
  const usuario = await abrir();
  await usuario.press(elegirPerfil(t.perfiles.familiar.titulo));
  await usuario.press(await entrarComo('Lucía (hija de Carmen)'));
  await screen.findByLabelText(copy.navegacion.panelFamiliar);
  expect(screen.getAllByTestId('pestana-activa')).toHaveLength(1);
  expect(screen.getByTestId('pestana-activa-Alertas')).toBeOnTheScreen();
  await usuario.press(screen.getByLabelText(copy.navegacion.panelFamiliar));
  expect(await screen.findByTestId('pestana-activa-Panel')).toBeOnTheScreen();
  expect(screen.queryByTestId('pestana-activa-Alertas')).toBeNull();
});

test('Coordinación entra a sus pendientes', async () => {
  const usuario = await abrir();
  await usuario.press(elegirPerfil(t.perfiles.coordinacion.titulo));
  await usuario.press(await entrarComo('Coordinación piloto Coyoacán'));
  expect(await screen.findByText(copy.coordinacion.titulo)).toBeOnTheScreen();
});

test('si el servidor no responde, lo dice en español y deja volver a intentar', async () => {
  let intentos = 0;
  rutas['/demo/usuarios'] = () => (++intentos === 1 ? { estado: 503, cuerpo: {} } : { estado: 200, cuerpo: USUARIOS });
  const usuario = await abrir();
  await usuario.press(elegirPerfil(t.perfiles.persona_mayor.titulo));
  expect(await screen.findByText(copy.errores.desconocido)).toBeOnTheScreen();
  await usuario.press(screen.getByLabelText(copy.comun.reintentar));
  expect(await entrarComo('Doña Carmen (persona mayor)')).toBeOnTheScreen();
});

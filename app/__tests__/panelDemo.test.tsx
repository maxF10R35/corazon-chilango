/**
 * P09 paso B: hora de demo en todas las pantallas, Panel de demo desde cualquier pantalla (firmado como DEMO),
 * reloj, cambio rápido de usuario y reinicio de datos.
 */
import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { copy, formatear } from '../src/copy/es-MX';
import { horaDemo } from '../src/copy/fechas';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorDemo } from '../src/state/demo';
import { ProveedorSesion, useSesion } from '../src/state/sesion';

const p = copy.panel;
const t = copy.entrada;
const INICIO = Date.parse('2026-11-23T09:00:00-06:00');
const HORA = 3600 * 1000;
const isoCdmx = (ms: number) => `${new Date(ms - 6 * HORA).toISOString().slice(0, 19)}-06:00`;

const USUARIOS = [
  { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen (persona mayor)' },
  { id: 'F-ANA', rol: 'familiar', etiqueta: 'Ana (hija de Luis)' },
  { id: 'F-FER', rol: 'familiar', etiqueta: 'Fer (contacto nuevo)' },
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
const CARMEN_DE_LUCIA = {
  persona_id: 'P-0012',
  alias: 'Doña Carmen',
  nombre_pila: 'Carmen',
  parentesco: 'hija',
  estado_vinculo: 'autorizado',
  orden: 1,
  principal: true,
  aviso: null,
  telefono: '+52 55 0000 0012',
};

type Llamada = { metodo: string; ruta: string; usuario?: string; cuerpo?: unknown };
let llamadas: Llamada[];
let ahora: number;
let modo: string;
let vencimientos: number[]; // fechas en que vence el plazo de alguna alerta
let usuariosTrasReiniciar: typeof USUARIOS;

function responder(estado: number, cuerpo: unknown): Response {
  return { ok: estado < 300, status: estado, json: async () => cuerpo } as Response;
}

const fetchFalso = jest.fn(async (url: string, opciones: RequestInit = {}) => {
  const ruta = url.replace(/^https?:\/\/[^/]+/, '');
  const metodo = opciones.method ?? 'GET';
  const usuario = (opciones.headers as Record<string, string> | undefined)?.['X-Demo-User'];
  const cuerpo = opciones.body ? JSON.parse(opciones.body as string) : undefined;
  llamadas.push({ metodo, ruta, usuario, cuerpo });
  const clave = `${metodo} ${ruta}`;
  const aplicar = (hasta: number) => {
    const aplicados = vencimientos.filter(v => v <= hasta).length;
    vencimientos = vencimientos.filter(v => v > hasta);
    ahora = hasta;
    return responder(200, { ahora: isoCdmx(ahora), eventos_aplicados: aplicados });
  };
  switch (clave) {
    case 'GET /health':
      return responder(200, { status: 'ok', app: 'Corazón Chilango', modo });
    case 'GET /demo/usuarios':
      return responder(200, USUARIOS);
    case 'GET /demo/reloj':
      return responder(200, { ahora: isoCdmx(ahora) });
    case 'POST /demo/reloj':
      return aplicar(ahora + (cuerpo as { horas: number }).horas * HORA);
    case 'POST /demo/reloj/proximo-vencimiento':
      return vencimientos.length === 0
        ? responder(409, { detail: 'No hay vencimientos pendientes.' })
        : aplicar(Math.min(...vencimientos));
    case 'POST /demo/reset':
      ahora = INICIO;
      USUARIOS.splice(0, USUARIOS.length, ...usuariosTrasReiniciar);
      return responder(200, { reloj: isoCdmx(ahora), conteos: {} });
    case 'GET /personas/P-0012':
      return responder(200, CARMEN);
    case 'GET /alertas':
      return responder(200, { alertas: [] });
    case 'GET /familiar/personas':
      return responder(200, usuario === 'F-FER' ? [] : [CARMEN_DE_LUCIA]);
    default:
      throw new TypeError(`sin ruta simulada: ${clave}`);
  }
});

const COPIA_USUARIOS = [...USUARIOS];
beforeEach(() => {
  USUARIOS.splice(0, USUARIOS.length, ...COPIA_USUARIOS);
  llamadas = [];
  ahora = INICIO;
  modo = 'demo';
  vencimientos = [];
  usuariosTrasReiniciar = [...COPIA_USUARIOS];
  fetchFalso.mockClear();
  global.fetch = fetchFalso as unknown as typeof fetch;
});

async function abrir() {
  await render(
    <ProveedorSesion>
      <ProveedorDemo>
        <Navegacion />
      </ProveedorDemo>
    </ProveedorSesion>,
  );
  return userEvent.setup();
}

const hora = (texto: string) => formatear(copy.horaDemo.abrir, { hora: texto });
const etiquetaAdelantar = (cuanto: string) => formatear(p.adelantarEtiqueta, { cuanto });

async function entrarComoCarmen(usuario: ReturnType<typeof userEvent.setup>) {
  await usuario.press(
    screen.getByLabelText(formatear(t.etiquetaElegir, { perfil: t.perfiles.persona_mayor.titulo })),
  );
  await usuario.press(
    await screen.findByLabelText(
      formatear(t.entrarComo, { etiqueta: 'Doña Carmen (persona mayor)' }),
    ),
  );
  await screen.findByText('¡Hola, Carmen!');
}

async function abrirPanelDesdeLaHora(
  usuario: ReturnType<typeof userEvent.setup>,
  texto = 'lun 23 nov, 09:00',
) {
  const [enEncabezado] = await screen.findAllByLabelText(hora(texto));
  await usuario.press(enEncabezado);
  await screen.findByText(p.reloj);
}

test('«lun 23 nov, 15:00»: la hora de demo con día, sin puntos ni «de»', () => {
  expect(horaDemo('2026-11-23T15:00:00-06:00')).toBe('lun 23 nov, 15:00');
  expect(horaDemo('2026-11-28T10:05:00-06:00')).toBe('sáb 28 nov, 10:05');
});

test('en modo demo la hora aparece desde la entrada y al tocarla se abre el Panel', async () => {
  const usuario = await abrir();
  expect(
    await screen.findByText(formatear(copy.horaDemo.etiqueta, { hora: 'lun 23 nov, 09:00' })),
  ).toBeOnTheScreen();
  await abrirPanelDesdeLaHora(usuario);
  expect(screen.getByText(formatear(p.ahora, { hora: 'lun 23 nov, 09:00' }))).toBeOnTheScreen();
  expect(llamadas.filter(l => l.ruta === '/demo/reloj').every(l => l.usuario === 'DEMO')).toBe(
    true,
  );
});

test('el acceso discreto de la entrada abre el Panel sin elegir usuario', async () => {
  const usuario = await abrir();
  await usuario.press(await screen.findByLabelText(t.panelDemo));
  expect(await screen.findByText(p.reloj)).toBeOnTheScreen();
  expect(screen.getByText(formatear(copy.estadoApi.ok, { status: 'ok' }))).toBeOnTheScreen();
});

test('sin modo demo no hay hora, ni acceso al Panel, ni llamadas al reloj', async () => {
  modo = 'produccion';
  await abrir();
  await waitFor(() => expect(llamadas.some(l => l.ruta === '/health')).toBe(true));
  expect(screen.queryByText(/Hora de demo/)).toBeNull();
  expect(screen.queryByLabelText(t.panelDemo)).toBeNull();
  expect(llamadas.some(l => l.ruta.startsWith('/demo/reloj'))).toBe(false);
});

test('con Carmen en pantalla, el Panel adelanta el reloj firmado como DEMO y la hora se actualiza', async () => {
  const usuario = await abrir();
  await entrarComoCarmen(usuario);
  await abrirPanelDesdeLaHora(usuario);

  await usuario.press(screen.getByLabelText(etiquetaAdelantar('+1 h')));
  expect(
    await screen.findByText(formatear(p.ahora, { hora: 'lun 23 nov, 10:00' })),
  ).toBeOnTheScreen();
  expect(screen.getByText(p.sinCambios)).toBeOnTheScreen();
  const adelanto = llamadas.find(l => l.metodo === 'POST' && l.ruta === '/demo/reloj')!;
  expect(adelanto).toMatchObject({ usuario: 'DEMO', cuerpo: { horas: 1 } });
  expect(screen.getAllByLabelText(hora('lun 23 nov, 10:00')).length).toBeGreaterThan(0);

  await usuario.press(screen.getByLabelText(etiquetaAdelantar('+24 h')));
  await screen.findByText(formatear(p.ahora, { hora: 'mar 24 nov, 10:00' }));
  await usuario.press(screen.getByLabelText(etiquetaAdelantar('+3 días')));
  await screen.findByText(formatear(p.ahora, { hora: 'vie 27 nov, 10:00' }));
  const horas = llamadas
    .filter(l => l.metodo === 'POST' && l.ruta === '/demo/reloj')
    .map(l => (l.cuerpo as { horas: number }).horas);
  expect(horas).toEqual([1, 24, 72]);
});

test('«Ir al próximo vencimiento» salta al plazo y cuenta los cambios; sin plazos lo dice', async () => {
  vencimientos = [INICIO + 6 * HORA, INICIO + 6 * HORA];
  const usuario = await abrir();
  await abrirPanelDesdeLaHora(usuario);

  await usuario.press(screen.getByLabelText(p.proximo));
  expect(
    await screen.findByText(formatear(p.ahora, { hora: 'lun 23 nov, 15:00' })),
  ).toBeOnTheScreen();
  expect(screen.getByText(formatear(p.variosCambios, { n: 2 }))).toBeOnTheScreen();

  await usuario.press(screen.getByLabelText(p.proximo));
  expect(await screen.findByText(p.sinVencimientos)).toBeOnTheScreen();
  expect(screen.getByText(formatear(p.ahora, { hora: 'lun 23 nov, 15:00' }))).toBeOnTheScreen();
});

test('un solo cambio se dice en singular', async () => {
  vencimientos = [INICIO + HORA / 2];
  const usuario = await abrir();
  await abrirPanelDesdeLaHora(usuario);
  await usuario.press(screen.getByLabelText(etiquetaAdelantar('+1 h')));
  expect(await screen.findByText(p.unCambio)).toBeOnTheScreen();
});

test('cambio rápido de usuario: desde Carmen se entra como Ana y no queda nada de Carmen', async () => {
  const usuario = await abrir();
  await entrarComoCarmen(usuario);
  await abrirPanelDesdeLaHora(usuario);

  expect(screen.getByText(p.grupos.persona_mayor)).toBeOnTheScreen();
  expect(screen.getByText(p.grupos.coordinacion)).toBeOnTheScreen();
  expect(screen.getByText(p.enUso)).toBeOnTheScreen();
  expect(screen.queryByLabelText(formatear(p.cambiarA, { etiqueta: 'Panel de demo' }))).toBeNull();
  const carmen = screen.getByLabelText(
    formatear(p.cambiarA, { etiqueta: 'Doña Carmen (persona mayor)' }),
  );
  expect(carmen).toBeDisabled();

  await usuario.press(
    screen.getByLabelText(formatear(p.cambiarA, { etiqueta: 'Ana (hija de Luis)' })),
  );
  expect(await screen.findByLabelText(copy.navegacion.alertas)).toBeOnTheScreen();
  expect(screen.queryByText(p.reloj)).toBeNull(); // el Panel se cerró
  expect(screen.queryByText('¡Hola, Carmen!')).toBeNull();
  expect(screen.queryByLabelText(copy.sos.etiqueta)).toBeNull(); // ya es la vista del familiar
  await waitFor(() =>
    expect(llamadas.some(l => l.ruta === '/familiar/personas' && l.usuario === 'F-ANA')).toBe(true),
  );
});

test('desde el Panel se puede volver a la pantalla de entrada', async () => {
  const usuario = await abrir();
  await entrarComoCarmen(usuario);
  await abrirPanelDesdeLaHora(usuario);
  await usuario.press(screen.getByLabelText(p.irEntrada));
  expect(await screen.findByText(t.tituloPerfil)).toBeOnTheScreen();
});

test('al cerrar el Panel se regresa a la misma pantalla y se vuelve a consultar', async () => {
  const usuario = await abrir();
  await entrarComoCarmen(usuario);
  await abrirPanelDesdeLaHora(usuario);
  const antes = llamadas.filter(l => l.ruta === '/personas/P-0012').length;
  await usuario.press(screen.getByLabelText(etiquetaAdelantar('+1 h')));
  await screen.findByText(formatear(p.ahora, { hora: 'lun 23 nov, 10:00' }));
  await usuario.press(screen.getByLabelText(copy.ajustes.volver));
  expect(await screen.findByText('¡Hola, Carmen!')).toBeOnTheScreen();
  await waitFor(() =>
    expect(llamadas.filter(l => l.ruta === '/personas/P-0012').length).toBeGreaterThan(antes),
  );
});

test('reiniciar datos pide confirmación; al confirmar el reloj vuelve al inicio', async () => {
  const usuario = await abrir();
  await abrirPanelDesdeLaHora(usuario);
  await usuario.press(screen.getByLabelText(etiquetaAdelantar('+24 h')));
  await screen.findByText(formatear(p.ahora, { hora: 'mar 24 nov, 09:00' }));

  await usuario.press(screen.getByLabelText(p.reiniciar));
  expect(await screen.findByText(p.reiniciarConfirmar.titulo)).toBeOnTheScreen();
  await usuario.press(screen.getByLabelText(p.reiniciarConfirmar.cancelar));
  expect(llamadas.some(l => l.ruta === '/demo/reset')).toBe(false);

  await usuario.press(screen.getByLabelText(p.reiniciar));
  await usuario.press(await screen.findByLabelText(p.reiniciarConfirmar.confirmar));
  expect(
    await screen.findByText(formatear(p.reiniciado, { hora: 'lun 23 nov, 09:00' })),
  ).toBeOnTheScreen();
  expect(llamadas.find(l => l.ruta === '/demo/reset')).toMatchObject({
    metodo: 'POST',
    usuario: 'DEMO',
  });
  expect(screen.getAllByLabelText(hora('lun 23 nov, 09:00')).length).toBeGreaterThan(0);
});

test('si la persona en uso ya no existe después de reiniciar, se regresa a la entrada', async () => {
  usuariosTrasReiniciar = COPIA_USUARIOS.filter(u => u.id !== 'F-FER');
  const usuario = await abrir();
  await abrirPanelDesdeLaHora(usuario);
  await usuario.press(
    screen.getByLabelText(formatear(p.cambiarA, { etiqueta: 'Fer (contacto nuevo)' })),
  );
  expect(await screen.findByText(copy.familiar.sinPersonas)).toBeOnTheScreen();

  await abrirPanelDesdeLaHora(usuario);
  await usuario.press(screen.getByLabelText(p.reiniciar));
  await usuario.press(await screen.findByLabelText(p.reiniciarConfirmar.confirmar));
  expect(await screen.findByText(t.tituloPerfil)).toBeOnTheScreen();
});

test('si la persona sigue existiendo después de reiniciar, se queda con ella y su pantalla se recarga', async () => {
  const usuario = await abrir();
  await entrarComoCarmen(usuario);
  await abrirPanelDesdeLaHora(usuario);
  await usuario.press(screen.getByLabelText(p.reiniciar));
  await usuario.press(await screen.findByLabelText(p.reiniciarConfirmar.confirmar));
  expect(await screen.findByText('¡Hola, Carmen!')).toBeOnTheScreen();
  expect(screen.queryByText(p.reloj)).toBeNull();
});

test('entrar como otra persona (o la misma tras reiniciar) no deja el aviso, la crisis ni el silencio de antes', async () => {
  let sesion!: ReturnType<typeof useSesion>;
  function Espia() {
    sesion = useSesion();
    return (
      <Text>{`${sesion.usuario?.id ?? 'nadie'}·${sesion.banner ? 'aviso' : '-'}·${sesion.huboCrisis}·${sesion.silencio}`}</Text>
    );
  }
  await render(
    <ProveedorSesion
      usuarioInicial={{
        id: 'P-0012',
        rol: 'persona_mayor',
        etiqueta: 'Doña Carmen (persona mayor)',
      }}
    >
      <Espia />
    </ProveedorSesion>,
  );
  await act(async () => {
    sesion.mostrarBanner({ regla: 'R1', para: 'familiar', nombre: 'Lucía' });
    sesion.marcarCrisis();
    sesion.alternarSilencio();
  });
  expect(screen.getByText('P-0012·aviso·true·true')).toBeOnTheScreen();
  const generacion = sesion.generacion;
  await act(async () =>
    sesion.entrar({ id: 'F-ANA', rol: 'familiar', etiqueta: 'Ana (hija de Luis)' }),
  );
  expect(screen.getByText('F-ANA·-·false·false')).toBeOnTheScreen();
  expect(sesion.generacion).toBeGreaterThan(generacion);
});

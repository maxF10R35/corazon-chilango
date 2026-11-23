/**
 * P09 paso B: hora de demo en todas las pantallas, Panel de demo desde cualquier pantalla (firmado como DEMO),
 * reloj, cambio rápido de usuario y reinicio de datos.
 */
import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import type { Bitacora, EnlaceActivacion } from '../src/api/client';
import { copy, formatear } from '../src/copy/es-MX';
import { fechaConDia } from '../src/copy/fechas';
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
let bitacora: Bitacora;
let enlaces: EnlaceActivacion[];
let respuestaActivar: number;

/** Cada respuesta es una copia, como llegaría por la red: cambiar los datos después no cambia lo ya recibido. */
function responder(estado: number, cuerpo: unknown): Response {
  const copia = JSON.parse(JSON.stringify(cuerpo ?? null));
  return { ok: estado < 300, status: estado, json: async () => copia } as Response;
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
    case 'GET /demo/bitacora':
      return responder(200, bitacora);
    case 'GET /demo/enlaces':
      return responder(200, enlaces);
    case 'POST /contactos/activar':
      if (respuestaActivar === 200)
        enlaces = enlaces.map(e =>
          e.token === (cuerpo as { token: string }).token ? { ...e, estado: 'usado' } : e,
        );
      return responder(respuestaActivar, { familiar_id: 'F-FER', estado: 'aceptado' });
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
  bitacora = { alertas: [], sesiones: [], tecnicos: [] };
  enlaces = [];
  respuestaActivar = 200;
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
  expect(fechaConDia('2026-11-23T15:00:00-06:00')).toBe('lun 23 nov, 15:00');
  expect(fechaConDia('2026-11-28T10:05:00-06:00')).toBe('sáb 28 nov, 10:05');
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

// --- Paso C: bitácora, enlaces de activación y ficha ---------------------------------------------------------

const b = p.bitacora;
const evento = (
  fecha: string,
  alerta: number,
  de: string | null,
  a: string,
  actor: Partial<Bitacora['alertas'][number]> = {},
) =>
  ({
    fecha,
    alerta_id: alerta,
    persona_id: alerta === 1 ? 'P-0007' : 'P-0012',
    persona_alias: alerta === 1 ? 'Don Luis' : 'Doña Carmen',
    regla: alerta === 1 ? 'R2' : 'R1',
    de_estado: de,
    a_estado: a,
    actor_id: 'sistema',
    actor_tipo: 'sistema',
    actor_nombre: null,
    motivo: null,
    ...actor,
  }) as Bitacora['alertas'][number];
const platica = (dia: number, extra: Partial<Bitacora['sesiones'][number]> = {}) =>
  ({
    fecha: `2026-11-${String(dia).padStart(2, '0')}T09:00:00-06:00`,
    persona_id: 'P-0012',
    persona_alias: 'Doña Carmen',
    duracion_seg: 180,
    consentimiento_aplicado: true,
    etiqueta: 'tranquilidad',
    confianza: 'media',
    subsenales: [],
    senal_apertura: null,
    senal_cierre: null,
    hubo_malestar_fisico: false,
    version_clasificador: 'demo-reglas-0.1',
    experimental: true,
    corregida_por_persona: false,
    regla_alerta: '0',
    alerta_id: null,
    ...extra,
  }) as Bitacora['sesiones'][number];

async function abrirPanel() {
  const usuario = await abrir();
  await abrirPanelDesdeLaHora(usuario);
  return usuario;
}

test('bitácora: el historial completo de una alerta, con quién hizo cada cambio y filtro por alerta', async () => {
  bitacora.alertas = [
    evento('2026-11-23T09:00:00-06:00', 1, null, 'Nueva', { motivo: 'Regla R2' }),
    evento('2026-11-23T09:00:00-06:00', 1, 'Nueva', 'Notificada'),
    evento('2026-11-23T15:00:00-06:00', 1, 'Notificada', 'Sin respuesta', {
      motivo: 'Venció el plazo; pasa a F-MARCO',
    }),
    evento('2026-11-23T20:00:00-06:00', 1, 'Pendiente de seguimiento humano', 'Atendida', {
      actor_id: 'C-COY01',
      actor_tipo: 'coordinacion',
      motivo: 'Llamé a Don Luis.',
    }),
    evento('2026-11-23T10:00:00-06:00', 2, 'Notificada', 'Notificada', {
      actor_id: 'F-LUCIA',
      actor_tipo: 'familiar',
      actor_nombre: 'Lucía',
      motivo: 'También recibe la alerta',
    }),
  ];
  const usuario = await abrirPanel();
  expect(await screen.findByText(b.titulo)).toBeOnTheScreen();
  expect(screen.getByText(b.nota)).toBeOnTheScreen();
  expect(screen.getByText(formatear(b.creada, { a: 'Nueva' }))).toBeOnTheScreen();
  expect(
    screen.getByText(formatear(b.cambio, { de: 'Notificada', a: 'Sin respuesta' })),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(formatear(b.quien, { actor: 'Coordinación', motivo: 'Llamé a Don Luis.' })),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(formatear(b.quien, { actor: 'Sistema', motivo: 'Regla R2' })),
  ).toBeOnTheScreen();
  expect(screen.getByText(formatear(b.sinCambio, { a: 'Notificada' }))).toBeOnTheScreen();
  expect(
    screen.getByText(formatear(b.quien, { actor: 'Lucía', motivo: 'También recibe la alerta' })),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(
      formatear(b.evento, { fecha: '23 nov, 20:00', id: 1, regla: 'R2', persona: 'Don Luis' }),
    ),
  ).toBeOnTheScreen();

  await usuario.press(
    screen.getByLabelText(formatear(b.filtro, { id: 2, regla: 'R1', persona: 'Doña Carmen' })),
  );
  expect(screen.queryByText(formatear(b.creada, { a: 'Nueva' }))).toBeNull();
  expect(screen.getByText(formatear(b.sinCambio, { a: 'Notificada' }))).toBeOnTheScreen();
  await usuario.press(screen.getByLabelText(b.todas));
  expect(screen.getByText(formatear(b.creada, { a: 'Nueva' }))).toBeOnTheScreen();
});

test('bitácora: las pláticas, de la más reciente a la más antigua, con etiqueta, confianza, versión y regla 0', async () => {
  bitacora.sesiones = [
    ...Array.from({ length: 11 }, (_, i) => platica(10 + i)),
    platica(23, {
      persona_alias: 'Don Luis',
      etiqueta: 'soledad',
      regla_alerta: 'R2',
      alerta_id: 1,
      duracion_seg: 40,
    }),
  ];
  const usuario = await abrirPanel();
  await usuario.press(await screen.findByLabelText(b.vistas.sesiones));

  const lineas = screen
    .getAllByText(/^\d+ nov, 09:00 · /)
    .map(nodo => nodo.props.children as string);
  expect(lineas).toHaveLength(10);
  expect(lineas[0]).toBe(
    formatear(b.platica, {
      fecha: '23 nov, 09:00',
      persona: 'Don Luis',
      duracion: b.menosDeUnMinuto,
    }),
  );
  expect(lineas[1]).toBe(
    formatear(b.platica, {
      fecha: '20 nov, 09:00',
      persona: 'Doña Carmen',
      duracion: formatear(b.minutos, { n: 3 }),
    }),
  );
  expect(screen.getByText(formatear(b.reglaAlerta, { regla: 'R2', id: 1 }))).toBeOnTheScreen();
  expect(screen.getAllByText(b.reglaNinguna)).toHaveLength(9);
  expect(
    screen.getAllByText(
      formatear(copy.senales.linea, { senal: 'Tranquilidad', confianza: 'media' }),
    ).length,
  ).toBeGreaterThan(0);
  expect(
    screen.getAllByText(formatear(b.experimental, { version: 'demo-reglas-0.1' })).length,
  ).toBeGreaterThan(0);

  await usuario.press(screen.getByLabelText(formatear(b.verTodas, { n: 12 })));
  expect(screen.getAllByText(/^\d+ nov, 09:00 · /)).toHaveLength(12);
});

test('bitácora: los eventos técnicos en palabras', async () => {
  bitacora.tecnicos = [
    {
      fecha: '2026-11-21T09:00:00-06:00',
      persona_id: 'P-0007',
      persona_alias: 'Don Luis',
      tipo: 'solicitud_acceso',
      motivo: 'F-ROBERTO pidió acceso',
    },
    {
      fecha: '2026-11-23T09:30:00-06:00',
      persona_id: 'P-0021',
      persona_alias: 'Doña Rosa',
      tipo: 'sesion_sin_consentimiento',
      motivo: null,
    },
  ];
  const usuario = await abrirPanel();
  await usuario.press(await screen.findByLabelText(b.vistas.tecnicos));
  expect(screen.getByText(b.tipos.sesion_sin_consentimiento)).toBeOnTheScreen();
  expect(screen.getByText(b.tipos.solicitud_acceso)).toBeOnTheScreen();
  expect(
    screen.getByText(formatear(b.tecnico, { fecha: '23 nov, 09:30', persona: 'Doña Rosa' })),
  ).toBeOnTheScreen();
  expect(screen.getByText('F-ROBERTO pidió acceso')).toBeOnTheScreen();
});

test('bitácora vacía: lo dice en cada vista', async () => {
  const usuario = await abrirPanel();
  expect(await screen.findByText(b.sinEventos)).toBeOnTheScreen();
  await usuario.press(screen.getByLabelText(b.vistas.sesiones));
  expect(screen.getByText(b.sinPlaticas)).toBeOnTheScreen();
  await usuario.press(screen.getByLabelText(b.vistas.tecnicos));
  expect(screen.getByText(b.sinTecnicos)).toBeOnTheScreen();
});

test('la bitácora se vuelve a consultar después de mover el reloj', async () => {
  const usuario = await abrirPanel();
  await screen.findByText(b.sinEventos);
  bitacora.alertas = [evento('2026-11-23T15:00:00-06:00', 1, 'Notificada', 'Sin respuesta')];
  await usuario.press(screen.getByLabelText(etiquetaAdelantar('+24 h')));
  expect(
    await screen.findByText(formatear(b.cambio, { de: 'Notificada', a: 'Sin respuesta' })),
  ).toBeOnTheScreen();
  expect(llamadas.filter(l => l.ruta === '/demo/bitacora').every(l => l.usuario === 'DEMO')).toBe(
    true,
  );
});

const ENLACE_FER: EnlaceActivacion = {
  familiar_id: 'F-FER',
  nombre_pila: 'Fer',
  parentesco: 'nieta',
  persona_alias: 'Don Frank',
  correo: 'fer@ejemplo.com',
  token: 'token-de-prueba',
  enlace: '/contactos/activar?token=token-de-prueba',
  estado: 'sin_usar',
};
const e = p.enlaces;

test('enlaces: «Activar y entrar como Fer» activa sin usuario y entra como Fer', async () => {
  enlaces = [ENLACE_FER];
  const usuario = await abrir();
  await entrarComoCarmen(usuario); // aunque haya alguien en pantalla, la activación va sin X-Demo-User
  await abrirPanelDesdeLaHora(usuario);
  expect(
    await screen.findByText(formatear(e.para, { nombre: 'Fer', correo: 'fer@ejemplo.com' })),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(formatear(e.deQuien, { persona: 'Don Frank', parentesco: 'nieta' })),
  ).toBeOnTheScreen();
  expect(screen.getByText(e.estados.sin_usar)).toBeOnTheScreen();

  await usuario.press(screen.getByLabelText(formatear(e.activar, { nombre: 'Fer' })));
  expect(await screen.findByText(copy.familiar.sinPersonas)).toBeOnTheScreen(); // ya es Fer, sin acceso todavía
  const activacion = llamadas.find(l => l.ruta === '/contactos/activar')!;
  expect(activacion).toMatchObject({
    metodo: 'POST',
    usuario: undefined,
    cuerpo: { token: 'token-de-prueba' },
  });
  expect(llamadas.some(l => l.ruta === '/familiar/personas' && l.usuario === 'F-FER')).toBe(true);
});

test('enlaces: uno usado o vencido no se puede activar; si falla, lo dice', async () => {
  enlaces = [
    { ...ENLACE_FER, estado: 'usado' },
    {
      ...ENLACE_FER,
      familiar_id: 'F-MIGUEL',
      nombre_pila: 'Miguel',
      token: 't2',
      estado: 'vencido',
    },
  ];
  await abrirPanel();
  expect(await screen.findByText(e.estados.usado)).toBeOnTheScreen();
  expect(screen.getByText(e.estados.vencido)).toBeOnTheScreen();
  expect(screen.queryByLabelText(formatear(e.activar, { nombre: 'Fer' }))).toBeNull();
  expect(screen.queryByLabelText(formatear(e.activar, { nombre: 'Miguel' }))).toBeNull();
});

test('enlaces: si el enlace ya no sirve (410), lo dice y se queda en el Panel', async () => {
  enlaces = [ENLACE_FER];
  respuestaActivar = 410;
  const usuario = await abrirPanel();
  await usuario.press(await screen.findByLabelText(formatear(e.activar, { nombre: 'Fer' })));
  expect(await screen.findByText(e.yaNoSirve)).toBeOnTheScreen();
  expect(screen.getByText(p.reloj)).toBeOnTheScreen();
});

test('sin enlaces, lo dice', async () => {
  await abrirPanel();
  expect(await screen.findByText(e.sinEnlaces)).toBeOnTheScreen();
});

test('«Generar propuesta de ficha» se ve, pero deshabilitado y con la decisión pendiente', async () => {
  await abrirPanel();
  expect(await screen.findByLabelText(p.ficha.generar)).toBeDisabled();
  expect(screen.getByText(p.ficha.pendiente)).toBeOnTheScreen();
});

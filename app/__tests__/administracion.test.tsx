import { render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { AccessibilityInfo, Vibration } from 'react-native';

import { ErrorApi, haySesionAdmin, olvidarSesionAdmin, type ResumenAdmin, type UsuarioDemo } from '../src/api/client';
import { ASSISTANT_NAME, copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { mensajeAlEntrar } from '../src/screens/administracion/EntrarAdministracion';
import { ProveedorSesion } from '../src/state/sesion';
import { crearApiFalsa, persona } from './apiFalsa';

const t = copy.administracion;
const CLAVE = 'clave-de-prueba';

const RESUMEN: ResumenAdmin = {
  servicios: {
    api: { ok: true, modo: 'demo' },
    voz: {
      responde: true, voz_a_texto: true, voz_de_cochi: true, voces: ['dora', 'alex'],
      dispositivo: 'cuda', modelo_voz_a_texto: 'large-v3-turbo', motor_cochi: 'kokoro',
    },
    ia: {
      clave_configurada: true, modelo_cochi: 'claude-sonnet-5-5', modelo_clasificador: 'claude-haiku-5-5',
      ultima_respuesta: '2026-11-26T21:30:00-06:00', ultimo_error: null, tope_alcanzado: false,
    },
  },
  interruptores: { vigentes: { cochi_ia: false, clasificador_ia: false }, historial: [], aplica: 'siguiente_platica' },
  usuarios: { personas_mayores: 5, familiares_principales: 4, demas_contactos: 3, contactos_sin_autorizar: 2, coordinacion: 1 },
  uso: {
    dias: [{
      dia: '2026-11-26', turnos_ia: 12, turnos_guion: 3, llamadas: 24, tokens_entrada: 9000, tokens_salida: 900,
      usd: 0.031, respaldos: 1, segundos_promedio: 2.3, segundos_maximo: 5.4,
    }],
    modelos: { 'claude-sonnet-5-5': { llamadas: 12, usd: 0.028, segundos_promedio: 2.3, segundos_maximo: 5.4 } },
    respaldos: { cochi_tiempo: 1 },
    seguridad: { posible_crisis: 2, marca_crisis: 1, crisis_por_ia: 0, filtro: 1 },
    gasto_total_usd: 0.031,
    tope_usd: 3.5,
  },
  parametros: {
    r2_minimo: 3, r2_ventana_dias: 5, r3_dias_sin_platica: 3, pausa_maxima_dias: 14,
    tolerancia_horas: { '1': 24, '2': 6, '3': 1.5, '4': 0.25 }, r5_tolerancia_horas: 72,
    coordinacion_llama_911_tras_min: 15, max_menciones_linea_vida: 2, platica_inactiva_min: 30,
    consentimiento_vigencia_dias: 365, linea_base_dias: 14, version_clasificador: 'demo-reglas-0.2',
    ia_modelo_cochi: 'claude-sonnet-5-5', ia_modelo_clasificador: 'claude-haiku-5-5',
    ia_espera_cochi_s: 8, ia_espera_clasificador_s: 5, ia_historial_turnos: 6, ia_tope_usd: 3.5,
  },
};

type Llamada = { metodo: string; ruta: string; encabezados: Record<string, string>; cuerpo?: unknown };

/** La API de Administración simulada: contraseña con intentos (como la real) y un resumen fijo. */
function apiAdmin() {
  const llamadas: Llamada[] = [];
  const resumen = structuredClone(RESUMEN);
  let fallos = 0;
  const responder = (status: number, cuerpo?: unknown) => ({ ok: status < 300, status, json: async () => cuerpo }) as Response;
  global.fetch = jest.fn(async (url: string, opciones?: RequestInit) => {
    const ruta = url.replace(/^https?:\/\/[^/]+/, '');
    const metodo = opciones?.method ?? 'GET';
    const encabezados = (opciones?.headers ?? {}) as Record<string, string>;
    const cuerpo = opciones?.body ? JSON.parse(opciones.body as string) : undefined;
    llamadas.push({ metodo, ruta, encabezados, cuerpo });
    if (ruta === '/health') return responder(200, { status: 'ok', app: 'x', modo: 'demo' });
    if (ruta === '/voz/estado') return responder(200, { voz_a_texto: false, voz_de_cochi: false, voces: [] });
    if (ruta === '/demo/usuarios') return responder(200, []);
    if (ruta === '/admin/entrar') {
      if (cuerpo.clave === CLAVE) return responder(200, { sesion: 'sesion-1', vence_en_s: 28800 });
      fallos += 1;
      if (fallos % 3 === 0) return responder(429, { detail: { motivo: 'espera', intentos_restantes: 0, espera_s: 300 } });
      return responder(401, { detail: { motivo: 'clave', intentos_restantes: 3 - (fallos % 3), espera_s: 0 } });
    }
    if (ruta === '/admin' && metodo === 'GET') return responder(200, resumen);
    const cambio = ruta.match(/^\/admin\/interruptores\/(\w+)$/);
    if (cambio && metodo === 'PUT') {
      resumen.interruptores.vigentes[cambio[1] as 'cochi_ia'] = cuerpo.valor;
      resumen.interruptores.historial.unshift({ clave: cambio[1] as 'cochi_ia', valor: cuerpo.valor, fecha: '2026-11-26T21:40:00-06:00', actor_id: 'ADMIN' });
      return responder(200, resumen.interruptores);
    }
    if (ruta === '/admin/probar-ia') return responder(200, { ok: true, motivo: null, modelo: 'claude-haiku-5-5', segundos: 0.8 });
    if (ruta === '/admin/salir') return responder(200, { ok: true });
    throw new TypeError(`ruta no simulada: ${metodo} ${ruta}`);
  }) as unknown as typeof fetch;
  return { llamadas, resumen };
}

async function abrirEntrada() {
  await render(
    <ProveedorSesion>
      <Navegacion />
    </ProveedorSesion>,
  );
  const u = userEvent.setup();
  await u.press(await screen.findByRole('button', { name: new RegExp(`^${t.entrar.titulo.replace('Entrar a ', '')}`) }));
  await screen.findByText(t.entrar.titulo);
  return u;
}

async function escribirYEntrar(u: ReturnType<typeof userEvent.setup>, clave: string) {
  await u.clear(screen.getByLabelText(t.entrar.etiqueta));
  await u.type(screen.getByLabelText(t.entrar.etiqueta), clave);
  await u.press(screen.getByRole('button', { name: t.entrar.boton }));
}

beforeEach(() => {
  jest.clearAllMocks();
  olvidarSesionAdmin();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
});

test('los mensajes al entrar dicen cuántos intentos quedan y cuánto esperar', () => {
  expect(mensajeAlEntrar(new ErrorApi('sinUsuario', 401, undefined, 'clave', [], { intentos_restantes: 2 }))).toBe(
    formatear(t.entrar.incorrecta, { n: 2 }),
  );
  expect(mensajeAlEntrar(new ErrorApi('sinUsuario', 401, undefined, 'clave', [], { intentos_restantes: 1 }))).toBe(t.entrar.incorrectaUno);
  expect(mensajeAlEntrar(new ErrorApi('espera', 429, undefined, 'espera', [], { espera_s: 300 }))).toBe(formatear(t.entrar.espera, { tiempo: '5 min' }));
  expect(mensajeAlEntrar(new ErrorApi('espera', 429, undefined, 'espera', [], { espera_s: 3600 }))).toBe(formatear(t.entrar.espera, { tiempo: '1 h' }));
  expect(mensajeAlEntrar(new ErrorApi('desconocido', 503, undefined, 'sin_clave_configurada'))).toBe(t.entrar.sinClave);
});

test('con la contraseña equivocada avisa los intentos y al tercero cuánto esperar', async () => {
  apiAdmin();
  const u = await abrirEntrada();
  await escribirYEntrar(u, 'mal');
  expect(await screen.findByText(formatear(t.entrar.incorrecta, { n: 2 }))).toBeOnTheScreen();
  await escribirYEntrar(u, 'mal');
  expect(await screen.findByText(t.entrar.incorrectaUno)).toBeOnTheScreen();
  await escribirYEntrar(u, 'mal');
  expect(await screen.findByText(formatear(t.entrar.espera, { tiempo: '5 min' }))).toBeOnTheScreen();
  expect(haySesionAdmin()).toBe(false);
});

test('con la contraseña correcta muestra las cifras, sin X-Demo-User y sin datos de personas', async () => {
  const { llamadas } = apiAdmin();
  const u = await abrirEntrada();
  await escribirYEntrar(u, CLAVE);
  expect(await screen.findByText(t.titulo, { exact: true })).toBeOnTheScreen();
  expect(await screen.findByText(t.servicios.enGpu)).toBeOnTheScreen();
  expect(screen.getByText(formatear(t.usuarios.fila, { nombre: t.usuarios.personas_mayores, n: 5 }))).toBeOnTheScreen();
  expect(screen.getByText(formatear(t.uso.gasto, { gasto: '0.03', tope: '3.50' }))).toBeOnTheScreen();
  expect(screen.getByText(formatear(t.usuarios.fila, { nombre: t.seguridad.posible_crisis, n: 2 }))).toBeOnTheScreen();
  expect(screen.getByText(formatear(t.parametros.r2, { minimo: 3, ventana: 5 }))).toBeOnTheScreen();
  const deAdmin = llamadas.filter(l => l.ruta === '/admin');
  expect(deAdmin.length).toBeGreaterThan(0);
  for (const l of deAdmin) {
    expect(l.encabezados['X-Admin-Token']).toBe('sesion-1');
    expect(l.encabezados['X-Demo-User']).toBeUndefined();
  }
  // La contraseña solo viaja al entrar.
  expect(llamadas.filter(l => JSON.stringify(l.cuerpo ?? '').includes(CLAVE)).map(l => l.ruta)).toEqual(['/admin/entrar']);
});

test('prender la IA pide confirmación, la manda a la API y aparece en el historial', async () => {
  const { llamadas } = apiAdmin();
  const u = await abrirEntrada();
  await escribirYEntrar(u, CLAVE);
  const nombre = formatear(t.interruptores.cochi_ia, { asistente: ASSISTANT_NAME });
  await u.press(await screen.findByRole('switch', { name: nombre }));
  const dialogo = await screen.findByText(formatear(t.interruptores.prender.titulo, { nombre }));
  expect(dialogo).toBeOnTheScreen();
  await u.press(screen.getByRole('button', { name: t.interruptores.prender.confirmar }));
  await waitFor(() => expect(llamadas.some(l => l.metodo === 'PUT' && l.ruta === '/admin/interruptores/cochi_ia')).toBe(true));
  expect(llamadas.find(l => l.metodo === 'PUT')?.cuerpo).toEqual({ valor: true });
  expect(
    await screen.findByText(formatear(t.interruptores.cambio, { fecha: '26 nov, 21:40', nombre, estado: t.interruptores.prendido })),
  ).toBeOnTheScreen();
});

test('cancelar no cambia nada; «Probar Claude» dice cuánto tardó; al salir se olvida la sesión', async () => {
  const { llamadas } = apiAdmin();
  const u = await abrirEntrada();
  await escribirYEntrar(u, CLAVE);
  const nombre = formatear(t.interruptores.clasificador_ia, { asistente: ASSISTANT_NAME });
  await u.press(await screen.findByRole('switch', { name: nombre }));
  await u.press(await screen.findByRole('button', { name: t.interruptores.prender.cancelar }));
  expect(llamadas.some(l => l.metodo === 'PUT')).toBe(false);

  await u.press(screen.getByRole('button', { name: new RegExp(`^${t.servicios.probar}`) }));
  expect(await screen.findByText(formatear(t.servicios.pruebaOk, { segundos: 0.8, modelo: 'claude-haiku-5-5' }))).toBeOnTheScreen();

  await u.press(screen.getByRole('button', { name: t.salir }));
  await waitFor(() => expect(haySesionAdmin()).toBe(false));
  expect(await screen.findByText(copy.entrada.tituloPerfil)).toBeOnTheScreen();
});

// --- La persona sabe cuándo hay IA (P18) ---------------------------------------------------------------------------

const CARMEN: UsuarioDemo = { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen' };
const c = copy.conversacion;

async function abrirPlatica(inicio: { ia_cochi?: boolean; ia_clasificador?: boolean }) {
  const datos = persona('P-0012', 'Carmen', ['compartir_familiar', 'aviso_en_crisis']);
  datos.platica.inicio = inicio;
  crearApiFalsa(datos);
  await render(
    <ProveedorSesion usuarioInicial={CARMEN}>
      <Navegacion />
    </ProveedorSesion>,
  );
  const u = userEvent.setup();
  await u.press(await screen.findByLabelText(formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })));
  await screen.findByLabelText(formatear(c.burbujaCochi, { asistente: ASSISTANT_NAME, texto: '¡Hola, Carmen! ¿Cómo amaneció?' }));
  return u;
}

test('con IA en la plática, la persona ve el aviso y al tocarlo, qué pasa con lo que platica', async () => {
  const u = await abrirPlatica({ ia_cochi: true, ia_clasificador: true });
  const aviso = screen.getByRole('button', { name: formatear(c.avisoIAEtiqueta, { asistente: ASSISTANT_NAME }) });
  expect(within(aviso).getByText(formatear(c.avisoIA, { asistente: ASSISTANT_NAME }))).toBeOnTheScreen();
  expect(screen.queryByText(copy.permisos.voz.titulo)).toBeNull();
  await u.press(aviso);
  expect(screen.getByText(copy.permisos.voz.titulo)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: c.avisoIACerrar })).toBeOnTheScreen();
});

test('también se avisa si la IA solo da la señal', async () => {
  await abrirPlatica({ ia_cochi: false, ia_clasificador: true });
  expect(screen.getByText(formatear(c.avisoIA, { asistente: ASSISTANT_NAME }))).toBeOnTheScreen();
});

test('sin IA no hay aviso', async () => {
  await abrirPlatica({ ia_cochi: false, ia_clasificador: false });
  expect(screen.queryByText(formatear(c.avisoIA, { asistente: ASSISTANT_NAME }))).toBeNull();
});

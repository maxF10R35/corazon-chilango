/**
 * P23 · Avisos push y correo en la app (docs/04 §3 puntos 1g y 1h, docs/03 casos 26 a 28): la tarjeta «Avisos en este
 * teléfono» y el registro del teléfono (familiar y Coordinación, solo en modo real), tocar el aviso abre Alertas o
 * Pendientes, «Olvidé mi PIN» con el código del correo y los correos reales en los formularios.
 */
import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { esAvisoDeAlerta, reiniciarAvisosPush } from '../src/recordatorios/avisosPush';
import { escribirCodigoCorreo } from '../src/screens/cuentas/RecuperarPin';
import { ProveedorDemo } from '../src/state/demo';
import { ProveedorSesion } from '../src/state/sesion';
import { TIPOS, crearApiFalsa, persona } from './apiFalsa';
import { CARMEN_DE_LUCIA, crearApiFamiliarFalsa } from './apiFamiliarFalsa';
import { CARMEN_REAL, LUCIA_REAL, crearApiReal } from './apiRealFalsa';
import { avisoDeAlerta, push, reiniciarNotificaciones, reiniciarPush } from './notificacionesFalsas';
import { guardado } from './secureStoreFalso';

const t = copy.avisosPush;
const cu = copy.cuentas;
const CLAVE_TOKEN = 'corazon-chilango.sesion';
const COORDINACION = { id: 'C-COY01', rol: 'coordinacion' as const, etiqueta: 'Coordinación Coyoacán' };

async function abrirApp(modo: 'real' | 'demo' = 'real') {
  await render(
    <ProveedorSesion>
      <ProveedorDemo modoInicial={modo}>
        <Navegacion />
      </ProveedorDemo>
    </ProveedorSesion>,
  );
  return userEvent.setup();
}

/** Coordinación sin pendientes: lo de siempre de /alertas y /coordinacion. */
function coordinacionSinPendientes() {
  global.fetch = jest.fn(async (url: string) => {
    const ruta = url.replace(/^https?:\/\/[^/]+/, '');
    const cuerpo =
      ruta === '/coordinacion'
        ? { id: 'C-COY01', nombre: 'Coordinación Coyoacán', horario: [], en_horario: true, abre_en: null }
        : { alertas: [] };
    return { ok: true, status: 200, json: async () => cuerpo } as Response;
  }) as unknown as typeof fetch;
}

beforeEach(() => {
  guardado.clear();
  reiniciarNotificaciones('undetermined');
  reiniciarPush();
  reiniciarAvisosPush();
});

describe('Avisos en el teléfono del familiar (docs/04 1h)', () => {
  test('la tarjeta explica para qué es; al permitir, el teléfono queda registrado en la API', async () => {
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    const u = await abrirApp();
    expect(await screen.findByText(t.detalle)).toBeOnTheScreen();
    expect(api.aparatos()).toEqual([]); // sin permiso no se registra nada
    await u.press(screen.getByLabelText(t.permitir));
    await waitFor(() => expect(api.aparatos()).toEqual(['token-fcm-de-prueba']));
    expect(screen.queryByText(t.detalle)).toBeNull();
    expect(api.llamadas.find(l => l.ruta === '/cuentas/aparato')?.sesion).toBe(true);
  });

  test('con el permiso ya dado, se registra al entrar y no se muestra la tarjeta', async () => {
    reiniciarNotificaciones('granted');
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    await abrirApp();
    await waitFor(() => expect(api.aparatos()).toEqual(['token-fcm-de-prueba']));
    expect(screen.queryByText(t.detalle)).toBeNull();
  });

  test('«Ahora no» la oculta sin pedir el permiso', async () => {
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(t.ahoraNo));
    expect(screen.queryByText(t.detalle)).toBeNull();
    expect(api.aparatos()).toEqual([]);
  });

  test('si los avisos están apagados en el teléfono, lo dice sin botón de permitir', async () => {
    reiniciarNotificaciones('denied');
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    await abrirApp();
    expect(await screen.findByText(t.negado)).toBeOnTheScreen();
    expect(screen.queryByLabelText(t.permitir)).toBeNull();
  });

  test('si Firebase cambia el identificador, se registra el nuevo', async () => {
    reiniciarNotificaciones('granted');
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    await abrirApp();
    await waitFor(() => expect(api.aparatos()).toEqual(['token-fcm-de-prueba']));
    await act(async () => push.alCambiarToken.forEach(fn => fn({ type: 'android', data: 'token-fcm-nuevo' })));
    await waitFor(() => expect(api.aparatos()).toEqual(['token-fcm-nuevo']));
  });

  test('sin Firebase en el APK no se registra nada y la app sigue igual', async () => {
    reiniciarNotificaciones('granted');
    push.token = null;
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    await abrirApp();
    expect(await screen.findByText(formatear(copy.alertas.vacio, { nombre: 'Carmen' }))).toBeOnTheScreen();
    await waitFor(() => expect(push.token).toBeNull());
    expect(api.aparatos()).toEqual([]);
  });

  test('al cerrar sesión, el teléfono deja de estar registrado', async () => {
    reiniciarNotificaciones('granted');
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    const u = await abrirApp();
    await waitFor(() => expect(api.aparatos()).toHaveLength(1));
    await u.press(await screen.findByLabelText(copy.navegacion.cuenta));
    await u.press(screen.getByLabelText(cu.cerrar.boton));
    await u.press(screen.getByLabelText(cu.cerrar.confirmar));
    expect(await screen.findByText(cu.bienvenida.titulo)).toBeOnTheScreen();
    expect(api.aparatos()).toEqual([]);
  });

  test('tocar el aviso abre Alertas, aunque estuviera en otra pestaña', async () => {
    reiniciarNotificaciones('granted');
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(copy.navegacion.cuenta));
    expect(await screen.findByLabelText(cu.cerrar.boton)).toBeOnTheScreen();
    await act(async () => push.alTocar.forEach(fn => fn(avisoDeAlerta())));
    expect(await screen.findByText(formatear(copy.alertas.vacio, { nombre: 'Carmen' }))).toBeOnTheScreen();
  });

  test('si la app estaba cerrada, al abrirla desde el aviso va a Alertas', async () => {
    reiniciarNotificaciones('granted');
    push.ultima = avisoDeAlerta();
    crearApiFamiliarFalsa({ personas: [{ ...CARMEN_DE_LUCIA }] });
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    await abrirApp();
    expect(await screen.findByText(formatear(copy.alertas.vacio, { nombre: 'Carmen' }))).toBeOnTheScreen();
    await waitFor(() => expect(push.ultima).toBeNull()); // no vuelve a abrirse con el mismo aviso
  });

  test('un recordatorio de medicamento no es un aviso de alerta', () => {
    const recordatorio = { notification: { request: { content: { data: {} }, trigger: { type: 'daily' } } } };
    expect(esAvisoDeAlerta(recordatorio as never)).toBe(false);
    expect(esAvisoDeAlerta(avisoDeAlerta() as never)).toBe(true);
  });
});

describe('Quién no ve la tarjeta ni registra el teléfono', () => {
  test('la persona mayor nunca registra su teléfono para avisos', async () => {
    reiniciarNotificaciones('granted');
    crearApiFalsa(persona(CARMEN_REAL.id, 'Carmen', TIPOS));
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(CARMEN_REAL));
    await abrirApp();
    expect(await screen.findByLabelText(copy.navegacion.ajustes)).toBeOnTheScreen();
    expect(api.llamadas.some(l => l.ruta === '/cuentas/aparato')).toBe(false);
  });

  test('en la demo no hay tarjeta ni registro', async () => {
    const { llamadas } = crearApiFamiliarFalsa();
    await render(
      <ProveedorSesion usuarioInicial={LUCIA_REAL}>
        <ProveedorDemo modoInicial="demo">
          <Navegacion />
        </ProveedorDemo>
      </ProveedorSesion>,
    );
    expect(await screen.findByText(formatear(copy.alertas.vacio, { nombre: 'Carmen' }))).toBeOnTheScreen();
    expect(screen.queryByText(t.detalle)).toBeNull();
    expect(llamadas.some((l: { ruta: string }) => l.ruta === '/cuentas/aparato')).toBe(false);
  });
});

describe('Avisos en el teléfono de Coordinación', () => {
  test('ve la tarjeta en Pendientes y, al permitir, registra su teléfono', async () => {
    coordinacionSinPendientes();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(COORDINACION));
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(t.permitir));
    await waitFor(() => expect(api.aparatos()).toEqual(['token-fcm-de-prueba']));
  });
});

describe('Olvidé mi PIN (docs/04 1g)', () => {
  async function irARecuperar() {
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(cu.bienvenida.yaTengo));
    await u.press(screen.getByLabelText(cu.entrar.olvidePinBoton));
    expect(await screen.findByText(cu.recuperar.intro)).toBeOnTheScreen();
    return u;
  }

  test('pide el código con su teléfono, pone su PIN nuevo dos veces y entra', async () => {
    crearApiFalsa(persona(CARMEN_REAL.id, 'Carmen', TIPOS));
    const api = crearApiReal({
      cuentas: [{ usuario: CARMEN_REAL, identificador: '5500000012', credencial: '27053194', avisoAceptado: true }],
      recuperacion: { telefono: '5500000012', codigo: '4821 0937' },
    });
    const u = await irARecuperar();
    await u.type(screen.getByLabelText(cu.entrar.telefono), '55 0000 0012');
    await u.press(screen.getByLabelText(cu.recuperar.mandar));
    expect(await screen.findByText(cu.recuperar.enviado)).toBeOnTheScreen();
    expect(api.llamadas.find(l => l.ruta === '/cuentas/recuperar')?.cuerpo).toEqual({ telefono: '5500000012' });
    await u.type(screen.getByLabelText(cu.recuperar.codigo), '48210937');
    expect(screen.getByLabelText(cu.recuperar.codigo)).toHaveDisplayValue('4821 0937');
    await u.type(screen.getByLabelText(cu.recuperar.pinNuevo), '61839027');
    await u.type(screen.getByLabelText(cu.recuperar.repetir), '61839020');
    await u.press(screen.getByLabelText(cu.recuperar.poner));
    expect(screen.getByText(cu.pin.noCoinciden)).toBeOnTheScreen();
    await u.clear(screen.getByLabelText(cu.recuperar.repetir));
    await u.type(screen.getByLabelText(cu.recuperar.repetir), '61839027');
    await u.press(screen.getByLabelText(cu.recuperar.poner));
    expect(await screen.findByLabelText(copy.navegacion.ajustes)).toBeOnTheScreen();
    expect(guardado.get(CLAVE_TOKEN)).toMatch(/^token-/);
    expect([...guardado.values()].join(' ')).not.toContain('61839027'); // el PIN no se guarda en el teléfono
  });

  test('el mensaje es el mismo exista o no la cuenta, y no dice a qué correo', async () => {
    crearApiFalsa(persona(CARMEN_REAL.id, 'Carmen', TIPOS));
    crearApiReal();
    const u = await irARecuperar();
    await u.type(screen.getByLabelText(cu.entrar.telefono), '5599999999');
    await u.press(screen.getByLabelText(cu.recuperar.mandar));
    expect(await screen.findByText(cu.recuperar.enviado)).toBeOnTheScreen();
    expect(cu.recuperar.enviado).not.toMatch(/@/);
  });

  test('un código que no sirve lo dice y deja pedir otro', async () => {
    crearApiFalsa(persona(CARMEN_REAL.id, 'Carmen', TIPOS));
    const api = crearApiReal({
      cuentas: [{ usuario: CARMEN_REAL, identificador: '5500000012', credencial: '27053194', avisoAceptado: true }],
      recuperacion: { telefono: '5500000012', codigo: '4821 0937' },
    });
    const u = await irARecuperar();
    await u.type(screen.getByLabelText(cu.entrar.telefono), '5500000012');
    await u.press(screen.getByLabelText(cu.recuperar.mandar));
    await u.type(await screen.findByLabelText(cu.recuperar.codigo), '00000000');
    await u.type(screen.getByLabelText(cu.recuperar.pinNuevo), '61839027');
    await u.type(screen.getByLabelText(cu.recuperar.repetir), '61839027');
    await u.press(screen.getByLabelText(cu.recuperar.poner));
    expect(await screen.findByText(cu.errores.codigo)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(cu.recuperar.otroCodigo));
    await waitFor(() => expect(api.llamadas.filter(l => l.ruta === '/cuentas/recuperar')).toHaveLength(2));
  });

  test('un teléfono incompleto no se manda', async () => {
    crearApiFalsa(persona(CARMEN_REAL.id, 'Carmen', TIPOS));
    const api = crearApiReal();
    const u = await irARecuperar();
    await u.type(screen.getByLabelText(cu.entrar.telefono), '55000');
    await u.press(screen.getByLabelText(cu.recuperar.mandar));
    expect(screen.getByText(formatear(copy.configuracion.familiarErrores.telefonoFaltan, { n: 5 }))).toBeOnTheScreen();
    expect(api.llamadas.some(l => l.ruta === '/cuentas/recuperar')).toBe(false);
  });

  test('el código se escribe como llega en el correo', () => {
    expect(escribirCodigoCorreo('48210937')).toBe('4821 0937');
    expect(escribirCodigoCorreo('4821-0937x9')).toBe('4821 0937');
    expect(escribirCodigoCorreo('482')).toBe('482');
  });
});

describe('Correos reales y el código por correo', () => {
  test('el cuidador se registra con un correo real', async () => {
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(cu.bienvenida.cuidador));
    await u.type(screen.getByLabelText(cu.campos.nombre), 'Lucía');
    await u.type(screen.getByLabelText(cu.campos.telefono), '5500000101');
    await u.type(screen.getByLabelText(cu.campos.correo), 'Lucia.Prueba@Gmail.com');
    await u.type(screen.getByLabelText(cu.campos.contrasena), 'lucia-clave');
    await u.type(screen.getByLabelText(cu.campos.contrasenaRepetir), 'lucia-clave');
    await u.type(screen.getByLabelText(cu.campos.parentesco), 'hija');
    await u.press(screen.getByLabelText(cu.registroCuidador.continuar));
    expect(screen.queryByText(cu.errores.correo)).toBeNull();
    expect(await screen.findByText(cu.registroCuidador.pasoPersona)).toBeOnTheScreen();
    expect(api.llamadas.some(l => l.ruta === '/cuentas/registro/cuidador')).toBe(false); // aún no: faltan 2 pasos
  });

  test('si el código de invitación salió por correo, lo dice debajo del código', async () => {
    crearApiFamiliarFalsa();
    const api = crearApiReal({ codigoAlta: 'K7M4-Q2XP', porCorreo: true });
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(copy.navegacion.contactos));
    await u.press(await screen.findByLabelText(copy.contactos.agregar));
    const f = copy.configuracion;
    await u.type(screen.getByLabelText(f.familiarNombre), 'Fer');
    await u.type(screen.getByLabelText(f.familiarParentesco), 'nieta');
    await u.type(screen.getByLabelText(f.familiarTelefono), '5500000403');
    await u.type(screen.getByLabelText(f.familiarCorreo), 'fer.prueba@outlook.com');
    await u.press(screen.getByLabelText(f.familiarGuardar));
    expect(await screen.findByText('K7M4-Q2XP')).toBeOnTheScreen();
    expect(screen.getByText(formatear(cu.codigoInvitacion.porCorreo, { nombre: 'Fer' }))).toBeOnTheScreen();
  });
});

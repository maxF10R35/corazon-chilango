/**
 * P21 · Modo real en la app (docs/01 §9, docs/04 §3 puntos 1a–1f, 7a y 8e): bienvenida y registro, entrar con PIN,
 * sesión guardada solo como token cifrado, aviso de privacidad, cerrar sesión, código de invitación, el cuidador en
 * espera y el cambio de PIN. Nunca `X-Demo-User`.
 */
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';

import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorDemo } from '../src/state/demo';
import { ProveedorSesion } from '../src/state/sesion';
import { escribirCodigo } from '../src/screens/cuentas/Invitacion';
import { TIPOS, crearApiFalsa, persona } from './apiFalsa';
import { CARMEN_DE_LUCIA, crearApiFamiliarFalsa } from './apiFamiliarFalsa';
import { CARMEN_REAL, LUCIA_REAL, crearApiReal } from './apiRealFalsa';
import { guardado } from './secureStoreFalso';

const t = copy.cuentas;
const CLAVE_TOKEN = 'corazon-chilango.sesion';
const PIN = '27053194';

function carmenSinPendientes() {
  return crearApiFalsa(persona(CARMEN_REAL.id, 'Carmen', TIPOS));
}

async function abrirApp() {
  await render(
    <ProveedorSesion>
      <ProveedorDemo modoInicial="real">
        <Navegacion />
      </ProveedorDemo>
    </ProveedorSesion>,
  );
  return userEvent.setup();
}

async function escribir(u: ReturnType<typeof userEvent.setup>, etiqueta: string, texto: string) {
  await u.type(screen.getByLabelText(etiqueta), texto);
}

beforeEach(() => guardado.clear());

describe('Bienvenida y registro de la persona mayor', () => {
  test('en modo real no hay usuarios de prueba ni Panel: «¿Quién va a registrarse?»', async () => {
    carmenSinPendientes();
    crearApiReal();
    await abrirApp();
    expect(await screen.findByText(t.bienvenida.titulo)).toBeOnTheScreen();
    expect(screen.getByLabelText(t.bienvenida.persona)).toBeOnTheScreen();
    expect(screen.getByLabelText(t.bienvenida.cuidador)).toBeOnTheScreen();
    expect(screen.queryByText(copy.entrada.tituloPerfil)).toBeNull();
    expect(screen.queryByLabelText(copy.entrada.panelDemo)).toBeNull();
  });

  test('crea su cuenta: dice qué corregir, muestra el aviso y guarda solo el token', async () => {
    carmenSinPendientes();
    const api = crearApiReal();
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(t.bienvenida.persona));
    await escribir(u, t.campos.nombre, 'Carmen');
    await escribir(u, t.campos.telefono, '55 0000 0012');
    expect(screen.getByLabelText(t.campos.telefono)).toHaveDisplayValue('5500000012');
    await escribir(u, t.pin.crear, '2705319x4');
    expect(screen.getByLabelText(t.pin.crear)).toHaveDisplayValue(PIN); // solo números
    await escribir(u, t.pin.repetir, '27053190');
    await u.press(screen.getByLabelText(t.registroPersona.continuar));
    expect(screen.getByText(t.pin.noCoinciden)).toBeOnTheScreen();
    await u.clear(screen.getByLabelText(t.pin.repetir));
    await escribir(u, t.pin.repetir, PIN);
    await u.press(screen.getByLabelText(t.registroPersona.continuar));

    expect(await screen.findByText(t.aviso.borrador)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(t.registroPersona.crear));
    await waitFor(() => expect(guardado.get(CLAVE_TOKEN)).toBe('token-1'));
    const registro = api.llamadas.find(l => l.ruta === '/cuentas/registro/persona');
    expect(registro?.cuerpo).toEqual({ nombre: 'Carmen', telefono: '5500000012', pin: PIN, aviso_version: '2026-11-28-borrador' });
    expect([...guardado.values()]).toEqual(['token-1']); // ni el PIN ni el teléfono en el teléfono
    expect(await screen.findByLabelText(copy.navegacion.ajustes)).toBeOnTheScreen();
    expect(api.conDemoUser).toEqual([]);
  });

  test('si la API dice que el PIN es fácil, regresa a corregirlo', async () => {
    carmenSinPendientes();
    crearApiReal();
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(t.bienvenida.persona));
    await escribir(u, t.campos.nombre, 'Carmen');
    await escribir(u, t.campos.telefono, '5500000012');
    await escribir(u, t.pin.crear, '12345678');
    await escribir(u, t.pin.repetir, '12345678');
    await u.press(screen.getByLabelText(t.registroPersona.continuar));
    await u.press(await screen.findByLabelText(t.registroPersona.crear));
    expect(await screen.findByText(t.errores.pin_facil)).toBeOnTheScreen();
    expect(screen.getByLabelText(t.pin.crear)).toBeOnTheScreen();
  });
});

describe('Entrar, sesión guardada y cerrar sesión', () => {
  test('al abrir la app con una sesión guardada entra directo, sin pedir el PIN', async () => {
    carmenSinPendientes();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(CARMEN_REAL));
    await abrirApp();
    expect(await screen.findByLabelText(copy.navegacion.ajustes)).toBeOnTheScreen();
    expect(screen.queryByText(t.bienvenida.titulo)).toBeNull();
    expect(api.llamadas.find(l => l.ruta === '/cuentas/yo')?.sesion).toBe(true);
  });

  test('una sesión que ya no vale se borra del teléfono y vuelve la bienvenida', async () => {
    carmenSinPendientes();
    crearApiReal();
    guardado.set(CLAVE_TOKEN, 'token-viejo');
    await abrirApp();
    expect(await screen.findByText(t.bienvenida.titulo)).toBeOnTheScreen();
    expect(guardado.has(CLAVE_TOKEN)).toBe(false);
  });

  test('entra con su teléfono y su PIN; si se equivoca, dice que revise y luego que espere', async () => {
    carmenSinPendientes();
    crearApiReal({ cuentas: [{ usuario: CARMEN_REAL, identificador: '5500000012', credencial: PIN, avisoAceptado: true }] });
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(t.bienvenida.yaTengo));
    await escribir(u, t.entrar.telefono, '5500000012');
    for (let i = 0; i < 2; i++) {
      await escribir(u, t.entrar.pin, '40718263');
      await u.press(screen.getByLabelText(t.entrar.entrar));
      expect(await screen.findByText(t.errores.credencial)).toBeOnTheScreen();
    }
    await escribir(u, t.entrar.pin, '40718263');
    await u.press(screen.getByLabelText(t.entrar.entrar));
    expect(await screen.findByText(`${t.errores.credencial} ${formatear(t.errores.espera, { minutos: 5 })}`)).toBeOnTheScreen();
    await escribir(u, t.entrar.pin, PIN);
    await u.press(screen.getByLabelText(t.entrar.entrar));
    expect(await screen.findByText(formatear(t.errores.espera, { minutos: 5 }))).toBeOnTheScreen();
  });

  test('sin el aviso aceptado solo ve el aviso; al aceptarlo entra', async () => {
    carmenSinPendientes();
    const api = crearApiReal({ cuentas: [{ usuario: CARMEN_REAL, identificador: '5500000012', credencial: PIN, avisoAceptado: false }] });
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(t.bienvenida.yaTengo));
    await escribir(u, t.entrar.telefono, '5500000012');
    await escribir(u, t.entrar.pin, PIN);
    await u.press(screen.getByLabelText(t.entrar.entrar));
    expect(await screen.findByText(t.aviso.borrador)).toBeOnTheScreen();
    expect(screen.queryByLabelText(copy.navegacion.ajustes)).toBeNull();
    await u.press(screen.getByLabelText(t.aviso.noAcepto));
    expect(screen.getByText(t.aviso.noAceptoDetalle)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(t.aviso.acepto));
    expect(await screen.findByLabelText(copy.navegacion.ajustes)).toBeOnTheScreen();
    expect(api.llamadas.some(l => l.ruta === '/cuentas/aviso' && l.metodo === 'POST')).toBe(true);
  });

  test('«Cerrar sesión» pide confirmar, la cierra en la API y borra el token', async () => {
    carmenSinPendientes();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(CARMEN_REAL));
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(copy.navegacion.ajustes));
    expect(await screen.findByText(formatear(t.cerrar.entro, { etiqueta: 'Carmen' }))).toBeOnTheScreen();
    await u.press(screen.getByLabelText(t.cerrar.boton));
    expect(screen.getByText(t.cerrar.mensajePin)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(t.cerrar.confirmar));
    expect(await screen.findByText(t.bienvenida.titulo)).toBeOnTheScreen();
    expect(guardado.has(CLAVE_TOKEN)).toBe(false);
    expect(api.sesionesAbiertas()).toBe(0);
  });
});

describe('Cuidador, código de invitación y PIN', () => {
  test('el cuidador registra a la persona en 3 pasos y luego solo ve «Esperando…»', async () => {
    crearApiFamiliarFalsa({ personas: [{ ...CARMEN_DE_LUCIA, estado_vinculo: 'aceptado', orden: null, principal: false, esperando: true }] });
    const api = crearApiReal({ codigoAlta: 'K7M4-Q2XP' });
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(t.bienvenida.cuidador));
    await escribir(u, t.campos.nombre, 'Lucía');
    await escribir(u, t.campos.telefono, '5500000101');
    await escribir(u, t.campos.correo, 'lucia@ejemplo.com');
    await escribir(u, t.campos.contrasena, 'clave-ficticia');
    await escribir(u, t.campos.contrasenaRepetir, 'clave-ficticia');
    await escribir(u, t.campos.parentesco, 'hija');
    await u.press(screen.getByLabelText(t.registroCuidador.continuar));
    await escribir(u, t.campos.nombrePersona, 'Carmen');
    await escribir(u, t.campos.telefonoPersona, '5500000012');
    await escribir(u, formatear(t.pin.crearPara, { nombre: 'Carmen' }), PIN);
    await escribir(u, t.pin.repetir, PIN);
    await u.press(screen.getByLabelText(t.registroCuidador.continuar));
    await u.press(await screen.findByLabelText(t.registroCuidador.crear));

    expect(await screen.findByText(formatear(t.esperando.titulo, { nombre: 'Carmen' }))).toBeOnTheScreen();
    const registro = api.llamadas.find(l => l.ruta === '/cuentas/registro/cuidador');
    expect(registro?.cuerpo).toMatchObject({ correo: 'lucia@ejemplo.com', parentesco: 'hija', persona: { nombre: 'Carmen', telefono: '5500000012', pin: PIN } });
    expect(screen.queryByLabelText(copy.navegacion.panelFamiliar)).toBeNull(); // nada de sus señales

    await u.press(screen.getByLabelText(t.esperando.agregar));
    await escribir(u, copy.configuracion.familiarNombre, 'Fer');
    await escribir(u, copy.configuracion.familiarParentesco, 'nieta');
    await escribir(u, copy.configuracion.familiarTelefono, '5500000403');
    await escribir(u, copy.configuracion.familiarCorreo, 'fer@ejemplo.com');
    await u.press(screen.getByLabelText(copy.configuracion.familiarGuardar));
    expect(await screen.findByText('K7M4-Q2XP')).toBeOnTheScreen();
    expect(screen.getByText(formatear(copy.contactos.listoCodigo, { contacto: 'Fer', nombre: 'Carmen' }))).toBeOnTheScreen();
    await u.press(screen.getByLabelText(t.codigoInvitacion.compartir));
    expect(compartir).toHaveBeenCalledWith({ message: expect.stringContaining('K7M4-Q2XP') });
    expect(api.conDemoUser).toEqual([]);
  });

  test('P22 (#54): cuando la persona lo autoriza, el cuidador pasa de «Esperando…» a su Panel al deslizar', async () => {
    const { datos } = crearApiFamiliarFalsa({ personas: [{ ...CARMEN_DE_LUCIA, estado_vinculo: 'aceptado', orden: null, principal: false, esperando: true }] });
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    await abrirApp();
    expect(await screen.findByText(formatear(t.esperando.titulo, { nombre: 'Carmen' }))).toBeOnTheScreen();
    datos.personas = [{ ...CARMEN_DE_LUCIA }]; // Carmen la autorizó con Cochi
    await screen.getByTestId('pantalla').props.refreshControl.props.onRefresh();
    expect(await screen.findByLabelText(copy.navegacion.panelFamiliar)).toBeOnTheScreen();
  });

  test('el familiar invitado escribe su código como sea y entra', async () => {
    crearApiFamiliarFalsa({ personas: [{ ...CARMEN_DE_LUCIA, estado_vinculo: 'aceptado', orden: null, principal: false }] });
    const api = crearApiReal({ invitacion: { codigo: 'K7M4-Q2XP', usuario: { id: 'F-FER', rol: 'familiar', etiqueta: 'Fer' } } });
    expect(escribirCodigo('k7m4 q2xp')).toBe('K7M4-Q2XP');
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(t.bienvenida.codigo));
    await escribir(u, t.campos.codigo, 'k7m4q2xp');
    expect(screen.getByLabelText(t.campos.codigo)).toHaveDisplayValue('K7M4-Q2XP');
    await escribir(u, t.campos.contrasena, 'fer-clave-ficticia');
    await escribir(u, t.campos.contrasenaRepetir, 'fer-clave-ficticia');
    await u.press(screen.getByLabelText(t.invitacion.entrar));
    expect(await screen.findByText(formatear(copy.familiar.sinAcceso, { nombre: 'Carmen' }))).toBeOnTheScreen();
    expect(api.llamadas.find(l => l.ruta === '/cuentas/invitacion')?.cuerpo).toEqual({
      codigo: 'K7M4-Q2XP',
      contrasena: 'fer-clave-ficticia',
      aviso_version: '2026-11-28-borrador',
    });
  });

  test('el familiar principal le pone un PIN nuevo a la persona', async () => {
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    const u = await abrirApp();
    await u.press(await screen.findByLabelText(copy.navegacion.cuenta));
    await u.press(screen.getByLabelText(formatear(t.cambiarPin.titulo, { nombre: 'Carmen' })));
    await escribir(u, formatear(t.cambiarPin.nuevo, { nombre: 'Carmen' }), '58203716');
    await escribir(u, t.pin.repetir, '58203716');
    await u.press(screen.getByLabelText(t.cambiarPin.guardar));
    expect(await screen.findByText(formatear(t.cambiarPin.listo, { nombre: 'Carmen' }))).toBeOnTheScreen();
    expect(api.llamadas.find(l => l.metodo === 'PUT' && l.ruta.endsWith('/pin'))).toMatchObject({
      ruta: '/personas/P-0012/pin',
      cuerpo: { pin: '58203716' },
      sesion: true,
    });
  });
});

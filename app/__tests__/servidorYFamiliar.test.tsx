import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';

import { API_URL_INICIAL, ErrorApi, api, fijarServidor, normalizarServidor } from '../src/api/client';
import { FormularioFamiliar } from '../src/components/FormularioFamiliar';
import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { mensajeDeError } from '../src/screens/persona/permisos';
import { ProveedorSesion } from '../src/state/sesion';
import { cargarServidor } from '../src/state/servidor';
import { crearApiFalsa, persona } from './apiFalsa';

const s = copy.entrada.servidor;
const t = copy.configuracion;

beforeEach(async () => {
  jest.clearAllMocks();
  fijarServidor(API_URL_INICIAL);
  await AsyncStorage.clear();
});

// --- «Servidor» (P17): la app instalada se conecta a la computadora del equipo -------------------------------------

async function abrirServidor() {
  await render(
    <ProveedorSesion>
      <Navegacion />
    </ProveedorSesion>,
  );
  const u = userEvent.setup();
  await u.press(await screen.findByLabelText(formatear(s.botonEtiqueta, { url: API_URL_INICIAL })));
  await screen.findByText(s.titulo, { exact: false });
  return u;
}

test('la dirección se prueba, se guarda en el teléfono y la app la usa desde ese momento', async () => {
  const falsa = crearApiFalsa(persona('P-0012', 'Carmen', []));
  const u = await abrirServidor();
  await u.clear(screen.getByLabelText(s.etiqueta));
  await u.type(screen.getByLabelText(s.etiqueta), '192.168.1.50:8000');
  await u.press(screen.getByLabelText(s.probar));
  expect(await screen.findByText(s.listo)).toBeOnTheScreen();
  expect(api.url).toBe('http://192.168.1.50:8000');
  expect(await AsyncStorage.getItem('corazon-chilango:servidor')).toBe('http://192.168.1.50:8000');
  expect(falsa.llamadas.some(l => l.ruta === '/health')).toBe(true);
});

test('si la computadora no contesta, lo dice y no guarda nada', async () => {
  const falsa = crearApiFalsa(persona('P-0012', 'Carmen', []));
  falsa.fallar('/health', 503);
  const u = await abrirServidor();
  await u.clear(screen.getByLabelText(s.etiqueta));
  await u.type(screen.getByLabelText(s.etiqueta), 'http://192.168.1.77:8000');
  await u.press(screen.getByLabelText(s.probar));
  expect(await screen.findByText(formatear(s.fallo, { url: 'http://192.168.1.77:8000' }))).toBeOnTheScreen();
  expect(api.url).toBe(API_URL_INICIAL);
  expect(await AsyncStorage.getItem('corazon-chilango:servidor')).toBeNull();
});

test('una dirección mal escrita se avisa sin intentar conectarse', async () => {
  const falsa = crearApiFalsa(persona('P-0012', 'Carmen', []));
  const u = await abrirServidor();
  const antes = falsa.llamadas.length;
  await u.clear(screen.getByLabelText(s.etiqueta));
  await u.type(screen.getByLabelText(s.etiqueta), 'mi compu en la sala');
  await u.press(screen.getByLabelText(s.probar));
  expect(await screen.findByText(s.invalida)).toBeOnTheScreen();
  expect(falsa.llamadas.length).toBe(antes);
});

test('al abrir la app se usa la dirección guardada', async () => {
  await AsyncStorage.setItem('corazon-chilango:servidor', 'http://10.0.0.8:8000');
  await cargarServidor();
  expect(api.url).toBe('http://10.0.0.8:8000');
});

test('normalizarServidor acepta IP, nombre y puerto, y rechaza lo que no es una dirección', () => {
  expect(normalizarServidor(' 192.168.1.50:8000/ ')).toBe('http://192.168.1.50:8000');
  expect(normalizarServidor('https://mi-compu.local:8000')).toBe('https://mi-compu.local:8000');
  expect(normalizarServidor('')).toBeNull();
  expect(normalizarServidor('mi compu')).toBeNull();
});

// --- #38: al agregar un familiar, la app dice qué dato revisar y por qué ----------------------------------------------

test('el formulario del familiar dice debajo de cada campo qué falta y no envía hasta que todo está bien', async () => {
  const guardar = jest.fn();
  await render(<FormularioFamiliar ocupado={false} onGuardar={guardar} onCancelar={jest.fn()} />);
  const u = userEvent.setup();
  await u.type(screen.getByLabelText(t.familiarNombre), 'Paty');
  await u.type(screen.getByLabelText(t.familiarTelefono), '5512345678'); // un teléfono normal, no ficticio
  await u.type(screen.getByLabelText(t.familiarCorreo), 'paty@gmail.com');
  await u.press(screen.getByLabelText(t.familiarGuardar));
  expect(screen.getByText(t.familiarErrores.parentesco)).toBeOnTheScreen();
  expect(screen.getByText(t.familiarErrores.telefono)).toBeOnTheScreen();
  expect(screen.getByText(t.familiarErrores.correo)).toBeOnTheScreen();
  expect(screen.queryByText(t.familiarErrores.nombre_pila)).toBeNull();
  expect(guardar).not.toHaveBeenCalled();

  await u.type(screen.getByLabelText(t.familiarParentesco), 'hija');
  await u.clear(screen.getByLabelText(t.familiarTelefono));
  await u.type(screen.getByLabelText(t.familiarTelefono), '5500000441');
  await u.clear(screen.getByLabelText(t.familiarCorreo));
  await u.type(screen.getByLabelText(t.familiarCorreo), 'paty@ejemplo.com');
  await waitFor(() => expect(screen.queryByText(t.familiarErrores.telefono)).toBeNull()); // se quita al corregir
  await u.press(screen.getByLabelText(t.familiarGuardar));
  expect(guardar).toHaveBeenCalledWith({ nombre_pila: 'Paty', parentesco: 'hija', telefono: '+52 55 0000 0441', correo: 'paty@ejemplo.com' });
});

test('P20: el teléfono acepta solo dígitos, dice cuántos faltan y se guarda con el +52', async () => {
  const guardar = jest.fn();
  await render(<FormularioFamiliar ocupado={false} onGuardar={guardar} onCancelar={jest.fn()} />);
  const u = userEvent.setup();
  await u.type(screen.getByLabelText(t.familiarNombre), 'Paty');
  await u.type(screen.getByLabelText(t.familiarParentesco), 'hija');
  await u.type(screen.getByLabelText(t.familiarCorreo), 'paty@ejemplo.com');
  await u.type(screen.getByLabelText(t.familiarTelefono), '55 00-00a04');
  expect(screen.getByLabelText(t.familiarTelefono)).toHaveDisplayValue('55000004'); // sin espacios ni letras
  await u.press(screen.getByLabelText(t.familiarGuardar));
  expect(screen.getByText(formatear(t.familiarErrores.telefonoFaltan, { n: 2 }))).toBeOnTheScreen();
  await u.type(screen.getByLabelText(t.familiarTelefono), '4');
  expect(screen.getByText(t.familiarErrores.telefonoFalta)).toBeOnTheScreen();
  await u.type(screen.getByLabelText(t.familiarTelefono), '19');
  expect(screen.getByLabelText(t.familiarTelefono)).toHaveDisplayValue('5500000441'); // no pasa de 10
  await u.press(screen.getByLabelText(t.familiarGuardar));
  expect(guardar).toHaveBeenCalledWith({ nombre_pila: 'Paty', parentesco: 'hija', telefono: '+52 55 0000 0441', correo: 'paty@ejemplo.com' });
});

test('si la API rechaza un dato, el mensaje dice cuál', () => {
  expect(mensajeDeError(new ErrorApi('datos', 422, undefined, undefined, ['telefono', 'correo']))).toBe(
    formatear(copy.errores.datosCampos, { campos: 'teléfono, correo' }),
  );
  expect(mensajeDeError(new ErrorApi('datos', 422))).toBe(copy.errores.datos); // sin campos, el mensaje de siempre
});

import { render, screen, userEvent } from '@testing-library/react-native';
import { Linking } from 'react-native';

import type { UsuarioDemo, VinculoPersona } from '../src/api/client';
import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { crearApiFalsa, persona } from './apiFalsa';

const t = copy.miFamilia;
const f = copy.configuracion;
const cd = copy.permisos.contacto;
const LUIS: UsuarioDemo = { id: 'P-0007', rol: 'persona_mayor', etiqueta: 'Don Luis' };
const CHELO: UsuarioDemo = { id: 'P-0044', rol: 'persona_mayor', etiqueta: 'Doña Chelo' };

const vinculo = (familiar_id: string, nombre_pila: string, parentesco: string, estado: VinculoPersona['estado'], orden: number | null) =>
  ({ familiar_id, nombre_pila, parentesco, estado, orden, alta_por: 'persona' }) as VinculoPersona;

function luis(activos: Parameters<typeof persona>[2] = ['compartir_familiar']) {
  const datos = persona('P-0007', 'Luis', activos);
  datos.vinculos = [
    { ...vinculo('F-ANA', 'Ana', 'hija', 'autorizado', 1), telefono: '5512345678' },
    { ...vinculo('F-MARCO', 'Marco', 'vecino de confianza', 'autorizado', 2), telefono: '5587654321' },
    vinculo('F-ROBERTO', 'Roberto', 'sobrino', 'solicitud_pendiente', null),
    vinculo('F-FER', 'Fer', 'nieta', 'aceptado', null),
    vinculo('F-PATY', 'Paty', 'nuera', 'invitado', null),
  ];
  return datos;
}

async function abrirMiFamilia(usuario: UsuarioDemo) {
  await render(
    <ProveedorSesion usuarioInicial={usuario}>
      <Navegacion />
    </ProveedorSesion>,
  );
  const u = userEvent.setup();
  await u.press(await screen.findByLabelText(copy.navegacion.miFamilia));
  await screen.findByRole('header', { name: t.titulo });
  return u;
}

test('familiares en orden, quién falta por activar y sin botón «Agregar» porque ya tiene familiares', async () => {
  crearApiFalsa(luis());
  await abrirMiFamilia(LUIS);
  expect(screen.getByText('Ana · hija')).toBeOnTheScreen();
  expect(screen.getByText(t.primero)).toBeOnTheScreen();
  expect(screen.getByText(formatear(t.despues, { orden: 2 }))).toBeOnTheScreen();
  expect(screen.getByText(formatear(t.pendienteActivar, { nombre: 'Paty' }))).toBeOnTheScreen();
  expect(screen.queryByLabelText(t.agregar)).toBeNull();
  expect(screen.getByText(formatear(t.pedir, { principal: 'Ana' }))).toBeOnTheScreen();
});

test('aprobar o rechazar la solicitud de Roberto', async () => {
  const api = crearApiFalsa(luis());
  const u = await abrirMiFamilia(LUIS);
  expect(screen.getByText(formatear(t.pidioVer, { nombre: 'Roberto', parentesco: 'sobrino' }))).toBeOnTheScreen();
  await u.press(screen.getByLabelText(formatear(t.aprobarEtiqueta, { nombre: 'Roberto' })));
  await u.press((await screen.findAllByLabelText(cd.ofrecer.cancelar)).at(-1)!); // #72: el «Ahora no» del diálogo
  expect(api.cambios()).toEqual([{ metodo: 'PUT', ruta: '/personas/P-0007/vinculos/F-ROBERTO', cuerpo: { decision: 'aprobar' } }]);
  expect(await screen.findByText('Roberto · sobrino')).toBeOnTheScreen();
  expect(screen.getByText(formatear(t.despues, { orden: 3 }))).toBeOnTheScreen();
});

test('el contacto que ya activó su cuenta: Cochi pregunta y con «Sí» queda autorizado; «Ahora no» no cambia nada', async () => {
  const api = crearApiFalsa(luis());
  const u = await abrirMiFamilia(LUIS);
  expect(screen.getByText(formatear(t.activoCuenta, { nombre: 'Fer' }))).toBeOnTheScreen();
  await u.press(screen.getByLabelText(t.ahoraNo));
  expect(screen.queryByText(formatear(t.activoCuenta, { nombre: 'Fer' }))).toBeNull();
  expect(api.cambios()).toEqual([]);
});

test('con «Sí» el contacto nuevo queda autorizado al final de la jerarquía', async () => {
  const api = crearApiFalsa(luis());
  const u = await abrirMiFamilia(LUIS);
  await u.press(screen.getByRole('button', { name: copy.comun.si }));
  await u.press((await screen.findAllByLabelText(cd.ofrecer.cancelar)).at(-1)!); // #72: el «Ahora no» del diálogo
  expect(api.cambios()).toEqual([{ metodo: 'PUT', ruta: '/personas/P-0007/vinculos/F-FER', cuerpo: { decision: 'autorizar' } }]);
  expect(await screen.findByText(formatear(t.autorizado, { nombre: 'Fer' }))).toBeOnTheScreen();
});

test('pedir a su principal que agregue a alguien: escribe el nombre, confirma y se crea la R5', async () => {
  const api = crearApiFalsa(luis());
  const u = await abrirMiFamilia(LUIS);
  await u.type(screen.getByLabelText(t.pedirNombre), 'Lupita');
  await u.press(screen.getByLabelText(formatear(t.pedirBoton, { principal: 'Ana' })));
  expect(screen.getByText(formatear(t.pedirConfirmar.mensaje, { principal: 'Ana', nombre: 'Lupita' }))).toBeOnTheScreen();
  await u.press(screen.getByLabelText(t.pedirConfirmar.confirmar));
  expect(api.cambios()).toEqual([{ metodo: 'POST', ruta: '/personas/P-0007/solicitudes-contacto', cuerpo: { nombre: 'Lupita' } }]);
  expect(await screen.findByText(formatear(t.pedido, { principal: 'Ana', nombre: 'Lupita' }))).toBeOnTheScreen();
});

test('sin el permiso de compartir no se puede pedir, y la app dice por qué', async () => {
  crearApiFalsa(luis([]));
  await abrirMiFamilia(LUIS);
  expect(screen.getByText(t.pedirNecesita)).toBeOnTheScreen();
  expect(screen.queryByLabelText(t.pedirNombre)).toBeNull();
});

test('sin familiares (caso C): «Agregar a alguien de su familia» con el formulario', async () => {
  const api = crearApiFalsa(persona('P-0044', 'Chelo', ['compartir_familiar']));
  const u = await abrirMiFamilia(CHELO);
  expect(screen.getByText(t.sinFamiliares)).toBeOnTheScreen();
  await u.press(screen.getByLabelText(t.agregar));
  await u.type(screen.getByLabelText(f.familiarNombre), 'Paty');
  await u.type(screen.getByLabelText(f.familiarParentesco), 'hija');
  await u.type(screen.getByLabelText(f.familiarTelefono), '5500000441');
  await u.type(screen.getByLabelText(f.familiarCorreo), 'paty@ejemplo.com');
  await u.press(screen.getByLabelText(f.familiarGuardar));
  expect(api.cambios()).toEqual([
    {
      metodo: 'POST',
      ruta: '/personas/P-0044/contactos',
      cuerpo: { nombre_pila: 'Paty', parentesco: 'hija', telefono: '5500000441', correo: 'paty@ejemplo.com' },
    },
  ]);
  expect(await screen.findByText(formatear(t.agregado, { nombre: 'Paty' }))).toBeOnTheScreen();
});


describe('P22: llamar, pedir que me llame y actualizar deslizando', () => {
  test('«Llamar a Ana» abre el marcador con sus 10 dígitos; los no autorizados no tienen botón', async () => {
    crearApiFalsa(luis());
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const u = await abrirMiFamilia(LUIS);
    await u.press(screen.getByRole('button', { name: formatear(t.llamarEtiqueta, { nombre: 'Ana', telefono: '55 1234 5678' }) }));
    expect(abrir).toHaveBeenCalledWith('tel:5512345678');
    expect(screen.queryByLabelText(formatear(t.llamar, { nombre: 'Fer' }))).toBeNull();
    expect(screen.queryByLabelText(formatear(t.pedirLlamada, { nombre: 'Paty' }))).toBeNull();
  });

  test('«Pedir a Ana que me llame» confirma y avisa a Ana', async () => {
    const api = crearApiFalsa(luis());
    const u = await abrirMiFamilia(LUIS);
    await u.press(screen.getByLabelText(formatear(t.pedirLlamada, { nombre: 'Ana' })));
    expect(screen.getByText(formatear(t.confirmarLlamada.titulo, { nombre: 'Ana' }))).toBeOnTheScreen();
    await u.press(screen.getByLabelText(t.confirmarLlamada.confirmar));
    expect(await screen.findByText(formatear(t.llamadaPedida, { nombre: 'Ana' }))).toBeOnTheScreen();
    expect(api.cambios()).toContainEqual({ metodo: 'POST', ruta: '/personas/P-0007/pedir-llamada', cuerpo: { familiar_id: 'F-ANA' } });
  });

  test('sin el permiso de compartir, dice qué activar y no pide nada', async () => {
    crearApiFalsa(luis([]));
    const u = await abrirMiFamilia(LUIS);
    await u.press(screen.getByLabelText(formatear(t.pedirLlamada, { nombre: 'Ana' })));
    await u.press(screen.getByLabelText(t.confirmarLlamada.confirmar));
    expect(await screen.findByText(formatear(t.llamadaSinPermiso, { nombre: 'Ana' }))).toBeOnTheScreen();
  });

  test('deslizar hacia abajo vuelve a pedir la familia', async () => {
    const api = crearApiFalsa(luis());
    await abrirMiFamilia(LUIS);
    const antes = api.llamadas.filter(l => l.ruta === '/personas/P-0007/vinculos').length;
    await screen.getByTestId('pantalla').props.refreshControl.props.onRefresh();
    await screen.findByText('Ana · hija');
    expect(api.llamadas.filter(l => l.ruta === '/personas/P-0007/vinculos').length).toBeGreaterThan(antes);
  });
});

describe('#72 · contacto para momentos difíciles al dar acceso', () => {
  test('sin familiar como contacto, al autorizar a Fer pregunta; con «Sí» Fer queda como su contacto', async () => {
    const api = crearApiFalsa(luis());
    const u = await abrirMiFamilia(LUIS);
    await u.press(screen.getByRole('button', { name: copy.comun.si }));
    expect(await screen.findByText(formatear(cd.ofrecer.titulo, { nombre: 'Fer' }))).toBeOnTheScreen();
    expect(screen.getByText(cd.ofrecer.mensaje)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(cd.ofrecer.confirmar));
    expect(await screen.findByText(formatear(cd.ofrecerListo, { nombre: 'Fer' }))).toBeOnTheScreen();
    expect(api.cambios()).toEqual([
      { metodo: 'PUT', ruta: '/personas/P-0007/vinculos/F-FER', cuerpo: { decision: 'autorizar' } },
      { metodo: 'PUT', ruta: '/personas/P-0007/contacto-dificil', cuerpo: { tipo: 'familiar', familiar_id: 'F-FER' } },
    ]);
  });

  test('si Coordinación es su contacto también pregunta, y al aprobar a Roberto con «Ahora no» no cambia nada', async () => {
    const datos = luis();
    datos.resumen.contacto_dificil = { tipo: 'coordinacion', id: 'C-COY01', nombre_pila: null };
    const api = crearApiFalsa(datos);
    const u = await abrirMiFamilia(LUIS);
    await u.press(screen.getByLabelText(formatear(t.aprobarEtiqueta, { nombre: 'Roberto' })));
    expect(await screen.findByText(formatear(cd.ofrecer.titulo, { nombre: 'Roberto' }))).toBeOnTheScreen();
    await u.press(screen.getAllByLabelText(cd.ofrecer.cancelar).at(-1)!); // el del diálogo, no el de la tarjeta de Fer
    expect(api.cambios()).toEqual([{ metodo: 'PUT', ruta: '/personas/P-0007/vinculos/F-ROBERTO', cuerpo: { decision: 'aprobar' } }]);
  });

  test('si ya tiene a un familiar como contacto no pregunta', async () => {
    const datos = luis();
    datos.resumen.contacto_dificil = { tipo: 'familiar', id: 'F-ANA', nombre_pila: 'Ana' };
    const api = crearApiFalsa(datos);
    const u = await abrirMiFamilia(LUIS);
    await u.press(screen.getByRole('button', { name: copy.comun.si }));
    expect(await screen.findByText(formatear(t.autorizado, { nombre: 'Fer' }))).toBeOnTheScreen();
    expect(screen.queryByText(formatear(cd.ofrecer.titulo, { nombre: 'Fer' }))).toBeNull();
    expect(api.cambios()).toHaveLength(1);
  });
});

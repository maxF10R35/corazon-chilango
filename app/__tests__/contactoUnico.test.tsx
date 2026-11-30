/**
 * P24 paso C · Contacto único en la app (decisiones #73 y #74): el familiar que ya tenía cuenta acepta o no ser
 * contacto de otra persona; el principal corrige el teléfono de un contacto que aún no acepta; el familiar cambia su
 * propio teléfono (modo real); el mismo teléfono dos veces se rechaza con un texto claro.
 */
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';

import type { PersonaDeFamiliar, UsuarioDemo, VinculoPersona } from '../src/api/client';
import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorDemo } from '../src/state/demo';
import { ProveedorSesion } from '../src/state/sesion';
import { CARMEN_DE_LUCIA, crearApiFamiliarFalsa, misDeCarmen } from './apiFamiliarFalsa';
import { LUCIA_REAL, crearApiReal } from './apiRealFalsa';
import { guardado } from './secureStoreFalso';

const t = copy.invitaciones;
const c = copy.contactos;
const f = copy.configuracion;
const LUCIA: UsuarioDemo = { id: 'F-LUCIA', rol: 'familiar', etiqueta: 'Lucía' };
const ROSA = { persona_id: 'P-0021', nombre_pila: 'Rosa', parentesco: 'sobrina' };
const SALVADOR: UsuarioDemo = { id: 'F-SALVADOR', rol: 'familiar', etiqueta: 'Salvador' };
const FRANK: PersonaDeFamiliar = { ...CARMEN_DE_LUCIA, persona_id: 'P-0031', alias: 'Don Frank', nombre_pila: 'Francisco', parentesco: 'hijo', telefono: '5500000031' };
const vinculo = (familiar_id: string, nombre_pila: string, estado: VinculoPersona['estado'], orden: number | null): VinculoPersona => ({
  familiar_id, nombre_pila, parentesco: 'nieta', estado, orden, alta_por: 'persona',
});

async function abrirComo(usuario: UsuarioDemo) {
  await render(
    <ProveedorSesion usuarioInicial={usuario}>
      <Navegacion />
    </ProveedorSesion>,
  );
  return userEvent.setup();
}

describe('#73 · otra persona lo agregó como contacto', () => {
  test('la invitación sale arriba de Alertas; al aceptar se avisa a la API y se dice qué sigue', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ invitaciones: [ROSA] });
    const u = await abrirComo(LUCIA);
    expect(await screen.findByText(formatear(t.detalle, { nombre: 'Rosa', parentesco: 'sobrina' }))).toBeOnTheScreen();
    await u.press(screen.getByLabelText(formatear(t.aceptarEtiqueta, { nombre: 'Rosa' })));
    expect(llamadas.find(l => l.ruta === '/familiar/invitaciones/P-0021')?.cuerpo).toEqual({ acepta: true });
    // Ahora acompaña a dos personas: la app pasa a «¿A quién quiere ver?» y el aviso de lo que hizo sigue a la vista.
    expect(await screen.findByText(copy.familiar.elegirPersona)).toBeOnTheScreen();
    expect(await screen.findByText(formatear(t.aceptada, { nombre: 'Rosa' }))).toBeOnTheScreen();
    expect(screen.queryByText(formatear(t.detalle, { nombre: 'Rosa', parentesco: 'sobrina' }))).toBeNull();
  });

  test('no aceptar pide confirmar; con «Cancelar» no pasa nada y con «No aceptar» se avisa a la API', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ invitaciones: [ROSA] });
    const u = await abrirComo(LUCIA);
    await u.press(await screen.findByLabelText(formatear(t.noAceptarEtiqueta, { nombre: 'Rosa' })));
    expect(screen.getByText(formatear(t.confirmarNo.mensaje, { nombre: 'Rosa' }))).toBeOnTheScreen();
    await u.press(screen.getByLabelText(t.confirmarNo.cancelar));
    expect(llamadas.filter(l => l.metodo === 'POST')).toEqual([]);
    await u.press(screen.getByLabelText(formatear(t.noAceptarEtiqueta, { nombre: 'Rosa' })));
    await u.press(screen.getAllByLabelText(t.confirmarNo.confirmar).at(-1)!);
    expect(llamadas.find(l => l.ruta === '/familiar/invitaciones/P-0021')?.cuerpo).toEqual({ acepta: false });
    expect(await screen.findByText(formatear(t.noAceptada, { nombre: 'Rosa' }))).toBeOnTheScreen();
  });

  test('si acompaña a varias personas, la invitación sale al elegir a quién ver', async () => {
    crearApiFamiliarFalsa({ personas: [CARMEN_DE_LUCIA, FRANK], invitaciones: [ROSA] });
    await abrirComo(LUCIA);
    expect(await screen.findByText(copy.familiar.elegirPersona)).toBeOnTheScreen();
    expect(await screen.findByText(formatear(t.detalle, { nombre: 'Rosa', parentesco: 'sobrina' }))).toBeOnTheScreen();
  });

  test('sin invitaciones no se muestra nada', async () => {
    crearApiFamiliarFalsa();
    await abrirComo(LUCIA);
    await screen.findByText(formatear(copy.alertas.vacio, { nombre: 'Carmen' }));
    expect(screen.queryByText(t.titulo)).toBeNull();
  });
});

describe('#74 · teléfono de un contacto', () => {
  function apiDeSalvador(extra: Parameters<typeof crearApiFamiliarFalsa>[0] = {}) {
    return crearApiFamiliarFalsa({
      personas: [FRANK],
      mis: { 'P-0031': misDeCarmen() },
      vinculos: [vinculo('F-SALVADOR', 'Salvador', 'autorizado', 1), vinculo('F-FER', 'Fer', 'invitado', null)],
      ...extra,
    });
  }

  test('el principal corrige el teléfono de un contacto que aún no acepta', async () => {
    const { llamadas } = apiDeSalvador();
    const u = await abrirComo(SALVADOR);
    await u.press(await screen.findByLabelText(copy.navegacion.contactos));
    expect(screen.getAllByLabelText(formatear(c.corregirTelefonoEtiqueta, { contacto: 'Fer' }))).toHaveLength(1); // solo Fer
    await u.press(screen.getByLabelText(formatear(c.corregirTelefonoEtiqueta, { contacto: 'Fer' })));
    await u.type(screen.getByLabelText(formatear(c.telefonoNuevo, { contacto: 'Fer' })), '55 0000 0405');
    await u.press(screen.getByLabelText(c.guardarTelefono));
    expect(llamadas.find(l => l.ruta === '/personas/P-0031/contactos/F-FER/telefono')?.cuerpo).toEqual({ telefono: '5500000405' });
    expect(await screen.findByText(formatear(c.telefonoCorregido, { contacto: 'Fer' }))).toBeOnTheScreen();
  });

  test('si el contacto ya tiene cuenta, dice que lo cambia él', async () => {
    apiDeSalvador({ conCuenta: ['F-FER'] });
    const u = await abrirComo(SALVADOR);
    await u.press(await screen.findByLabelText(copy.navegacion.contactos));
    await u.press(await screen.findByLabelText(formatear(c.corregirTelefonoEtiqueta, { contacto: 'Fer' })));
    await u.type(screen.getByLabelText(formatear(c.telefonoNuevo, { contacto: 'Fer' })), '5500000405');
    await u.press(screen.getByLabelText(c.guardarTelefono));
    expect(await screen.findByText(c.errores.tiene_cuenta)).toBeOnTheScreen();
  });

  test('agregar un teléfono que ya está en su lista lo dice claro', async () => {
    apiDeSalvador();
    const u = await abrirComo(SALVADOR);
    await u.press(await screen.findByLabelText(copy.navegacion.contactos));
    await u.press(await screen.findByLabelText(c.agregar));
    await u.type(screen.getByLabelText(f.familiarNombre), 'Lucy');
    await u.type(screen.getByLabelText(f.familiarParentesco), 'vecina');
    await u.type(screen.getByLabelText(f.familiarTelefono), '5500000101');
    await u.type(screen.getByLabelText(f.familiarCorreo), 'lucy@ejemplo.com');
    await u.press(screen.getByLabelText(f.familiarGuardar));
    expect(await screen.findByText(c.errores.ya_en_su_lista)).toBeOnTheScreen();
  });
});

describe('#74 · Mi teléfono (modo real)', () => {
  const CLAVE_TOKEN = 'corazon-chilango.sesion';

  async function abrirReal() {
    crearApiFamiliarFalsa();
    const api = crearApiReal();
    guardado.clear();
    guardado.set(CLAVE_TOKEN, api.abrirSesion(LUCIA_REAL));
    await render(
      <ProveedorSesion>
        <ProveedorDemo modoInicial="real">
          <Navegacion />
        </ProveedorDemo>
      </ProveedorSesion>,
    );
    const u = userEvent.setup();
    await u.press(await screen.findByLabelText(copy.navegacion.cuenta));
    return { api, u };
  }

  test('el familiar cambia su teléfono en Cuenta', async () => {
    const { api, u } = await abrirReal();
    await u.type(await screen.findByLabelText(copy.miTelefono.titulo), '5500000199');
    await u.press(screen.getByLabelText(copy.miTelefono.guardar));
    await waitFor(() => expect(api.llamadas.find(l => l.ruta === '/cuentas/telefono')?.cuerpo).toEqual({ telefono: '5500000199' }));
    expect(await screen.findByText(copy.miTelefono.listo)).toBeOnTheScreen();
  });

  test('a un teléfono que ya es de otro contacto lo dice; y pide los 10 dígitos', async () => {
    const { api, u } = await abrirReal();
    await u.type(await screen.findByLabelText(copy.miTelefono.titulo), '55000');
    await u.press(screen.getByLabelText(copy.miTelefono.guardar));
    expect(api.llamadas.find(l => l.ruta === '/cuentas/telefono')).toBeUndefined(); // incompleto: ni se manda
    await u.clear(screen.getByLabelText(copy.miTelefono.titulo));
    await u.type(screen.getByLabelText(copy.miTelefono.titulo), '5500000102');
    await u.press(screen.getByLabelText(copy.miTelefono.guardar));
    expect(await screen.findByText(c.errores.telefono_en_uso)).toBeOnTheScreen();
  });
});

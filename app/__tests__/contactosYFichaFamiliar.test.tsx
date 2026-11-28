import { render, screen, userEvent } from '@testing-library/react-native';

import type { PersonaDeFamiliar, RasgoFicha, UsuarioDemo, VinculoPersona } from '../src/api/client';
import { ASSISTANT_NAME, copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { CARMEN_DE_LUCIA, crearApiFamiliarFalsa, misDeCarmen, vista } from './apiFamiliarFalsa';

const c = copy.contactos;
const t = copy.fichaFamiliar;
const f = copy.configuracion;
const SALVADOR: UsuarioDemo = { id: 'F-SALVADOR', rol: 'familiar', etiqueta: 'Salvador' };
const FRANK: PersonaDeFamiliar = { ...CARMEN_DE_LUCIA, persona_id: 'P-0031', alias: 'Don Frank', nombre_pila: 'Francisco', parentesco: 'hijo', telefono: '+52 55 0000 0031' };
const vinculo = (familiar_id: string, nombre_pila: string, parentesco: string, estado: VinculoPersona['estado'], orden: number | null): VinculoPersona => ({
  familiar_id,
  nombre_pila,
  parentesco,
  estado,
  orden,
  alta_por: 'persona',
});
const DE_FRANK = () => [
  vinculo('F-TONO', 'Antonio', 'compadre', 'autorizado', 2),
  vinculo('F-FER', 'Fer', 'nieta', 'aceptado', null),
  vinculo('F-SALVADOR', 'Salvador', 'hijo', 'autorizado', 1),
];

function apiDeSalvador(extra: Parameters<typeof crearApiFamiliarFalsa>[0] = {}) {
  return crearApiFamiliarFalsa({ personas: [FRANK], mis: { 'P-0031': misDeCarmen() }, vinculos: DE_FRANK(), ...extra });
}

async function abrir() {
  await render(
    <ProveedorSesion usuarioInicial={SALVADOR}>
      <Navegacion />
    </ProveedorSesion>,
  );
  return userEvent.setup();
}

async function llenar(u: ReturnType<typeof userEvent.setup>, conNombre = true) {
  if (conNombre) await u.type(screen.getByLabelText(f.familiarNombre), 'Fer');
  await u.type(screen.getByLabelText(f.familiarParentesco), 'nieta');
  await u.type(screen.getByLabelText(f.familiarTelefono), '5500000403');
  await u.type(screen.getByLabelText(f.familiarCorreo), 'fer@ejemplo.com');
}

describe('Contactos (D10)', () => {
  test('en orden de jerarquía, con su estado y sin teléfonos', async () => {
    apiDeSalvador();
    const u = await abrir();
    await u.press(await screen.findByLabelText(copy.navegacion.contactos));
    const nombres = (await screen.findAllByText(/ · (hijo|compadre|nieta)$/)).map(n => n.props.children);
    expect(nombres).toEqual(['Salvador · hijo', 'Antonio · compadre', 'Fer · nieta']);
    expect(screen.getByText(c.primero)).toBeOnTheScreen();
    expect(screen.getByText(formatear(c.estados.aceptado, { nombre: 'Francisco' }))).toBeOnTheScreen();
    expect(screen.queryByText(/\+52/)).toBeNull();
  });

  test('agregar un contacto con correo y apodos', async () => {
    const { llamadas } = apiDeSalvador();
    const u = await abrir();
    await u.press(await screen.findByLabelText(copy.navegacion.contactos));
    await u.press(await screen.findByLabelText(c.agregar));
    await llenar(u);
    await u.type(screen.getByLabelText(c.apodos), 'Fer, Ferchis');
    await u.press(screen.getByLabelText(f.familiarGuardar));
    expect(llamadas.find(l => l.metodo === 'POST')?.cuerpo).toEqual({
      nombre_pila: 'Fer',
      parentesco: 'nieta',
      telefono: '+52 55 0000 0403',
      correo: 'fer@ejemplo.com',
      apodos: ['Fer', 'Ferchis'],
    });
    expect(await screen.findByText(formatear(c.listo, { contacto: 'Fer', nombre: 'Francisco' }))).toBeOnTheScreen();
  });

  test('atender la R5 desde la alerta: el formulario llega con el nombre y la solicitud queda ligada', async () => {
    const r5 = vista({ id: 9, persona_id: 'P-0031', persona_nombre_pila: 'Francisco', regla: 'R5', nivel: null, contacto_solicitado: 'Fer', acciones_permitidas: ['llame', 'visite', 'descarte', 'no_puedo_atender', 'intento_contacto'] });
    const { llamadas } = apiDeSalvador({ alertas: [r5] });
    const u = await abrir();
    await u.press(await screen.findByLabelText(formatear(copy.alertas.verAlerta, { motivo: formatear(copy.alertas.motivos.R5, { contacto: 'Fer' }) })));
    expect(screen.queryByRole('button', { name: copy.alertas.tiposAccion.llame })).toBeNull(); // no aplica a una solicitud
    await u.press(await screen.findByLabelText(copy.alertas.agregarContacto));
    expect(screen.getByText(formatear(c.paraSolicitud, { nombre: 'Francisco' }))).toBeOnTheScreen();
    expect(screen.getByLabelText(f.familiarNombre).props.value).toBe('Fer');
    await llenar(u, false);
    await u.press(screen.getByLabelText(f.familiarGuardar));
    expect(llamadas.find(l => l.ruta === '/personas/P-0031/contactos')?.cuerpo).toMatchObject({ nombre_pila: 'Fer', alerta_r5_id: 9 });
  });
});

describe('Ficha de conversación (D11, 8c)', () => {
  const rasgo = (id: number, campo: string, valor: string, estado: RasgoFicha['estado']): RasgoFicha => ({
    id,
    campo,
    valor,
    origen: 'ia_primera_sesion',
    estado,
    editado_por: null,
    confirmado_en: estado === 'confirmado' ? 'x' : null,
  });
  const ficha = () => [
    rasgo(1, 'trato', 'usted', 'confirmado'),
    rasgo(6, 'estilo', 'le gusta bromear', 'propuesto'),
    rasgo(7, 'habitual', 'habla de sus dolores casi todos los días', 'propuesto'),
    rasgo(8, 'temas_que_alegran', 'el futbol', 'rechazado'),
  ];

  async function abrirFicha(extra: Parameters<typeof crearApiFamiliarFalsa>[0] = {}) {
    const api = apiDeSalvador({ ficha: ficha(), ...extra });
    const u = await abrir();
    await u.press(await screen.findByLabelText(copy.navegacion.panelFamiliar));
    await u.press(await screen.findByLabelText(formatear(t.abrir, { nombre: 'Francisco' })));
    await screen.findByText(formatear(t.leyenda, { nombre: 'Francisco', asistente: ASSISTANT_NAME }));
    return { u, ...api };
  }

  test('lo confirmado y lo propuesto, con la leyenda; lo descartado no aparece', async () => {
    await abrirFicha();
    expect(screen.getByText(copy.ficha.tratos.usted)).toBeOnTheScreen();
    expect(screen.getByText(formatear(t.estados.confirmado, { nombre: 'Francisco' }))).toBeOnTheScreen();
    expect(screen.getAllByText(formatear(t.estados.propuesto, { asistente: ASSISTANT_NAME }))).toHaveLength(2);
    expect(screen.queryByText('el futbol')).toBeNull();
    // Lo confirmado se puede editar, pero no descartar: solo la persona lo borra.
    expect(screen.queryByLabelText(formatear(t.descartarEtiqueta, { campo: t.campos.trato }))).toBeNull();
  });

  test('editar lo propuesto lo deja esperando que la persona lo confirme', async () => {
    const { u, llamadas } = await abrirFicha();
    await u.press(screen.getByLabelText(formatear(t.editarEtiqueta, { campo: t.campos.estilo })));
    await u.clear(screen.getByLabelText(t.campos.estilo));
    await u.type(screen.getByLabelText(t.campos.estilo), 'le gusta bromear y que le hablen derecho');
    await u.press(screen.getByLabelText(t.guardar));
    expect(llamadas.find(l => l.metodo === 'PUT')).toEqual({
      metodo: 'PUT',
      ruta: '/personas/P-0031/ficha/6',
      cuerpo: { valor: 'le gusta bromear y que le hablen derecho' },
    });
    expect(await screen.findByText(formatear(t.estados.editado, { nombre: 'Francisco' }))).toBeOnTheScreen();
  });

  test('al editar lo confirmado avisa que la persona tendrá que confirmarlo de nuevo', async () => {
    const { u } = await abrirFicha();
    await u.press(screen.getByLabelText(formatear(t.editarEtiqueta, { campo: t.campos.trato })));
    expect(screen.getByText(formatear(t.avisoConfirmado, { nombre: 'Francisco' }))).toBeOnTheScreen();
  });

  test('descartar lo propuesto pide confirmar', async () => {
    const { u, llamadas } = await abrirFicha();
    await u.press(screen.getByLabelText(formatear(t.descartarEtiqueta, { campo: t.campos.habitual })));
    expect(screen.getByText(formatear(t.confirmarDescartar.mensaje, { nombre: 'Francisco', asistente: ASSISTANT_NAME }))).toBeOnTheScreen();
    await u.press(screen.getByLabelText(t.confirmarDescartar.confirmar));
    expect(llamadas.filter(l => l.metodo === 'POST')).toEqual([{ metodo: 'POST', ruta: '/personas/P-0031/ficha/7/descartar', cuerpo: undefined }]);
    expect(screen.queryByText('habla de sus dolores casi todos los días')).toBeNull();
  });

  test('P20: «Proponer algo» queda esperando que la persona lo confirme', async () => {
    const { u, llamadas } = await abrirFicha();
    await u.press(screen.getByLabelText(t.proponer));
    expect(screen.getByText(t.proponerPregunta)).toBeOnTheScreen();
    await u.press(screen.getByRole('radio', { name: t.campos.temas_sensibles }));
    expect(screen.getByText(formatear(t.proponerAyuda, { nombre: 'Francisco', asistente: ASSISTANT_NAME }))).toBeOnTheScreen();
    await u.type(screen.getByLabelText(formatear(copy.ficha.escribir, { campo: t.campos.temas_sensibles })), 'la venta de su casa');
    await u.press(screen.getByLabelText(t.guardar));
    expect(llamadas.filter(l => l.metodo === 'POST')).toEqual([
      { metodo: 'POST', ruta: '/personas/P-0031/ficha', cuerpo: { campo: 'temas_sensibles', valor: 'la venta de su casa' } },
    ]);
    expect(await screen.findByText(formatear(t.propuesto, { nombre: 'Francisco' }))).toBeOnTheScreen();
    expect(screen.getByText('la venta de su casa')).toBeOnTheScreen();
    expect(screen.getAllByText(formatear(t.estados.editado, { nombre: 'Francisco' }))).toHaveLength(1); // no «Propuesto por Cochi»
  });
});

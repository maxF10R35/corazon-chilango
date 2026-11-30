import { render, screen, userEvent } from '@testing-library/react-native';
import * as Speech from 'expo-speech';

import type { UsuarioDemo } from '../src/api/client';
import { ASSISTANT_NAME, copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { crearApiFalsa, persona } from './apiFalsa';

const t = copy.configuracion;
const p = copy.permisos;
const CHELO: UsuarioDemo = { id: 'P-0044', rol: 'persona_mayor', etiqueta: 'Doña Chelo' };
const CARMEN: UsuarioDemo = { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen' };

async function abrir(usuario: UsuarioDemo) {
  await render(
    <ProveedorSesion usuarioInicial={usuario}>
      <Navegacion />
    </ProveedorSesion>,
  );
  return userEvent.setup();
}

const pregunta = (texto: string) => screen.findByText(texto);
const tocar = (u: ReturnType<typeof userEvent.setup>, etiqueta: string) => u.press(screen.getByLabelText(etiqueta));

beforeEach(() => jest.clearAllMocks());

test('primer uso de Doña Chelo: Cochi lee cada paso, guarda cada respuesta y termina en el inicio', async () => {
  const api = crearApiFalsa(persona('P-0044', 'Consuelo', [], { configuracion_pendiente: true }));
  const u = await abrir(CHELO);

  expect(await pregunta(formatear(t.bienvenida, { asistente: ASSISTANT_NAME }))).toBeOnTheScreen();
  expect(Speech.speak).not.toHaveBeenCalled(); // el navegador exige un toque antes de hablar
  await tocar(u, t.empezar);
  expect(Speech.speak).toHaveBeenLastCalledWith(
    `${p.tipos.compartir_familiar.explicacion} ${p.tipos.compartir_familiar.pregunta}`,
    expect.objectContaining({ language: 'es-MX' }),
  );
  expect(screen.getByText(formatear(t.paso, { actual: 1, total: 11 }))).toBeOnTheScreen();

  await tocar(u, copy.comun.si); // compartir
  await pregunta(p.tipos.medicamentos.pregunta);
  await tocar(u, copy.comun.no); // recordatorios
  await pregunta(p.tipos.ubicacion.explicacion);
  await tocar(u, t.siguiente); // ubicación: solo informa
  await pregunta(p.tipos.escalamiento_coordinacion.pregunta);
  await tocar(u, copy.comun.si);
  await pregunta(p.tipos.aviso_en_crisis.pregunta);
  await tocar(u, copy.comun.si);
  await pregunta(p.contacto.pregunta);
  await u.press(screen.getByRole('radio', { name: p.contacto.coordinacion }));
  await pregunta(p.tipos.domicilio_emergencia.pregunta);
  await tocar(u, copy.comun.si);
  await u.type(screen.getByLabelText(p.domicilio.etiqueta), 'Calle Ficticia 44');
  await tocar(u, p.domicilio.guardar);
  await pregunta(t.nombrePregunta);
  await u.clear(screen.getByLabelText(t.nombreEtiqueta));
  await u.type(screen.getByLabelText(t.nombreEtiqueta), 'Chelo');
  await tocar(u, t.guardar);
  await pregunta(t.tratoPregunta);
  await u.press(screen.getByRole('radio', { name: t.tratoUsted }));
  await pregunta(t.temasPregunta);
  await tocar(u, t.omitir);
  await pregunta(t.familiarPregunta);
  await tocar(u, copy.comun.si);
  await u.type(screen.getByLabelText(t.familiarNombre), 'Paty');
  await u.type(screen.getByLabelText(t.familiarParentesco), 'hija');
  await u.type(screen.getByLabelText(t.familiarTelefono), '5500000441');
  await u.type(screen.getByLabelText(t.familiarCorreo), 'paty@ejemplo.com');
  await tocar(u, t.familiarGuardar);
  await pregunta(formatear(t.familiarListo, { nombre: 'Paty' }));
  await tocar(u, t.siguiente);
  expect(await pregunta(formatear(t.fin, { nombre: 'Chelo' }))).toBeOnTheScreen();

  const consentimiento = (tipo: string, vigente: boolean) => ({
    metodo: 'PUT',
    ruta: `/personas/P-0044/consentimientos/${tipo}`,
    cuerpo: { vigente, confirmo_consecuencia: false },
  });
  expect(api.cambios()).toEqual([
    consentimiento('compartir_familiar', true),
    consentimiento('medicamentos', false), // el «No» también queda registrado
    consentimiento('escalamiento_coordinacion', true),
    consentimiento('aviso_en_crisis', true),
    { metodo: 'PUT', ruta: '/personas/P-0044/contacto-dificil', cuerpo: { tipo: 'coordinacion' } },
    consentimiento('domicilio_emergencia', true),
    { metodo: 'PUT', ruta: '/personas/P-0044/domicilio-emergencia', cuerpo: { domicilio: 'Calle Ficticia 44' } },
    { metodo: 'POST', ruta: '/personas/P-0044/ficha', cuerpo: { campo: 'nombre_preferido', valor: 'Chelo' } },
    { metodo: 'POST', ruta: '/personas/P-0044/ficha', cuerpo: { campo: 'trato', valor: 'usted' } },
    {
      metodo: 'POST',
      ruta: '/personas/P-0044/contactos',
      cuerpo: { nombre_pila: 'Paty', parentesco: 'hija', telefono: '5500000441', correo: 'paty@ejemplo.com' },
    },
  ]);

  await tocar(u, t.irInicio);
  expect(await screen.findByText(formatear(copy.inicio.saludo, { nombre: 'Chelo' }))).toBeOnTheScreen();
});

test('sin el aviso a Coordinación, Coordinación no se puede elegir como contacto', async () => {
  crearApiFalsa(persona('P-0044', 'Consuelo', [], { configuracion_pendiente: true }));
  const u = await abrir(CHELO);
  await screen.findByLabelText(t.empezar);
  await tocar(u, t.empezar);
  for (const respuesta of [copy.comun.no, copy.comun.no]) {
    await tocar(u, respuesta); // compartir, recordatorios
  }
  await tocar(u, t.siguiente);
  await pregunta(p.tipos.escalamiento_coordinacion.pregunta);
  await tocar(u, copy.comun.no);
  await pregunta(p.tipos.aviso_en_crisis.pregunta);
  await tocar(u, copy.comun.no);
  await pregunta(p.contacto.pregunta);
  expect(screen.getByRole('radio', { name: p.contacto.coordinacion })).toBeDisabled();
  expect(screen.getByText(p.contacto.coordinacionNecesita)).toBeOnTheScreen();
  expect(screen.getByText(p.contacto.despues)).toBeOnTheScreen(); // #72: todavía no tiene familia autorizada
});

test('#72 · con familia autorizada, el paso del contacto la muestra y no dice que aparecerá después', async () => {
  const datos = persona('P-0012', 'Carmen', [], { configuracion_pendiente: true });
  datos.vinculos = [
    { familiar_id: 'F-LUCIA', nombre_pila: 'Lucía', parentesco: 'hija', estado: 'autorizado', orden: 1, alta_por: 'persona' },
  ];
  crearApiFalsa(datos);
  const u = await abrir(CARMEN);
  await screen.findByLabelText(t.empezar);
  await tocar(u, t.empezar);
  for (const respuesta of [copy.comun.no, copy.comun.no]) await tocar(u, respuesta);
  await tocar(u, t.siguiente);
  for (const paso of [p.tipos.escalamiento_coordinacion.pregunta, p.tipos.aviso_en_crisis.pregunta]) {
    await pregunta(paso);
    await tocar(u, copy.comun.no);
  }
  await pregunta(p.contacto.pregunta);
  expect(screen.getByRole('radio', { name: formatear(p.contacto.familiar, { nombre: 'Lucía', parentesco: 'hija' }) })).toBeOnTheScreen();
  expect(screen.queryByText(p.contacto.despues)).toBeNull();
});

test('quien ya configuró entra directo al inicio y puede repasar con Cochi desde Ajustes, sin el alta de familiar', async () => {
  const datos = persona('P-0012', 'Carmen', ['compartir_familiar', 'escalamiento_coordinacion', 'aviso_en_crisis']);
  datos.vinculos = [
    { familiar_id: 'F-LUCIA', nombre_pila: 'Lucía', parentesco: 'hija', estado: 'autorizado', orden: 1, alta_por: 'persona' },
  ];
  const api = crearApiFalsa(datos);
  const u = await abrir(CARMEN);
  expect(await screen.findByText(formatear(copy.inicio.saludo, { nombre: 'Carmen' }))).toBeOnTheScreen();

  await tocar(u, copy.navegacion.ajustes);
  await tocar(u, formatear(copy.ajustes.repasar, { asistente: ASSISTANT_NAME }));
  await tocar(u, t.empezar);
  expect(screen.getByText(formatear(t.paso, { actual: 1, total: 10 }))).toBeOnTheScreen(); // sin el paso del familiar

  // Repasar no es un primer uso: decir «No» a compartir pide la misma confirmación que en Ajustes.
  await tocar(u, copy.comun.no);
  expect(await screen.findByText(p.confirmarCompartir.mensaje)).toBeOnTheScreen();
  await tocar(u, p.confirmarCompartir.cancelar);
  expect(api.cambios()).toEqual([]);
  expect(screen.getByText(p.tipos.compartir_familiar.pregunta)).toBeOnTheScreen(); // sigue en el mismo paso

  await tocar(u, copy.ajustes.volver);
  expect(await screen.findByLabelText(copy.ajustes.permisos)).toBeOnTheScreen();
});

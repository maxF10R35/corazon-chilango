import { render, screen, userEvent } from '@testing-library/react-native';

import type { UsuarioDemo } from '../src/api/client';
import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { crearApiFalsa, persona } from './apiFalsa';

const a = copy.ajustes;
const CARMEN: UsuarioDemo = { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen' };

async function abrirAjustes() {
  await render(
    <ProveedorSesion usuarioInicial={CARMEN}>
      <Navegacion />
    </ProveedorSesion>,
  );
  const u = userEvent.setup();
  await u.press(await screen.findByLabelText(copy.navegacion.ajustes));
  return u;
}

const carmen = () => persona('P-0012', 'Carmen', ['compartir_familiar']);

describe('Estoy de viaje', () => {
  test('elige una semana, la fecha la pone la API y puede quitar la pausa', async () => {
    const api = crearApiFalsa(carmen());
    const u = await abrirAjustes();
    await u.press(screen.getByLabelText(a.viaje));
    expect(await screen.findByText(copy.viaje.inactiva)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(copy.viaje.opciones[7]));
    expect(await screen.findByText(formatear(copy.viaje.activa, { fecha: '30 de noviembre de 2026' }))).toBeOnTheScreen();
    await u.press(screen.getByLabelText(copy.viaje.quitar));
    expect(await screen.findByText(copy.viaje.inactiva)).toBeOnTheScreen();
    expect(api.cambios().map(c => c.cuerpo)).toEqual([{ dias: 7 }, {}]);
  });
});

describe('Mis señales', () => {
  test('cada plática con su señal y confianza, «Señal inconclusa» si es baja, leyenda y «No era así»', async () => {
    const datos = carmen();
    datos.senales = [
      { sesion_id: 31, fecha: '2026-11-22T10:15:00-06:00', senal: 'tristeza', confianza: 'media', mostrar_como: 'senal', corregida_por_persona: false },
      { sesion_id: 30, fecha: '2026-11-21T10:15:00-06:00', senal: 'alegría', confianza: 'baja', mostrar_como: 'inconcluso', corregida_por_persona: false },
    ];
    const api = crearApiFalsa(datos);
    const u = await abrirAjustes();
    await u.press(screen.getByLabelText(a.senales));
    expect(await screen.findByText('Tristeza · confianza media')).toBeOnTheScreen();
    expect(screen.getByText(copy.fijos.inconcluso)).toBeOnTheScreen();
    expect(screen.getByText(copy.comun.leyenda)).toBeOnTheScreen();

    await u.press(screen.getByLabelText(formatear(copy.senales.noEraAsiEtiqueta, { fecha: '22 de noviembre de 2026' })));
    expect(screen.getByText(copy.senales.confirmarNoEraAsi.mensaje)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(copy.senales.confirmarNoEraAsi.confirmar));
    expect(api.cambios()).toEqual([{ metodo: 'PUT', ruta: '/personas/P-0012/senales/31/no-era-asi', cuerpo: undefined }]);
    expect(await screen.findByText(copy.senales.corregida)).toBeOnTheScreen();
  });
});

describe('Así me gusta platicar', () => {
  const conFicha = () => {
    const datos = persona('P-0031', 'Frank', ['compartir_familiar']);
    datos.ficha = [
      { id: 1, campo: 'trato', valor: 'usted', origen: 'formulario', estado: 'confirmado', editado_por: null, confirmado_en: 'x' },
      { id: 6, campo: 'estilo', valor: 'le gusta bromear y que le hablen derecho', origen: 'ia_primera_sesion', estado: 'editado', editado_por: 'F-SALVADOR', confirmado_en: null },
      { id: 7, campo: 'habitual', valor: 'habla de sus dolores casi todos los días', origen: 'ia_primera_sesion', estado: 'propuesto', editado_por: null, confirmado_en: null },
      { id: 8, campo: 'temas_que_alegran', valor: 'el futbol', origen: 'ia_primera_sesion', estado: 'rechazado', editado_por: null, confirmado_en: null },
    ];
    return datos;
  };

  test('Cochi pregunta lo pendiente; Sí lo confirma y No lo rechaza; lo rechazado no aparece', async () => {
    const api = crearApiFalsa(conFicha());
    await render(
      <ProveedorSesion usuarioInicial={{ id: 'P-0031', rol: 'persona_mayor', etiqueta: 'Don Frank' }}>
        <Navegacion />
      </ProveedorSesion>,
    );
    const u = userEvent.setup();
    await u.press(await screen.findByLabelText(copy.navegacion.ajustes));
    await u.press(screen.getByLabelText(a.ficha));
    const pregunta = formatear(copy.ficha.pregunta, {
      campo: copy.ficha.campos.estilo,
      valor: 'le gusta bromear y que le hablen derecho',
    });
    expect(await screen.findByText(pregunta)).toBeOnTheScreen();
    expect(screen.getByText(copy.ficha.tratos.usted)).toBeOnTheScreen();
    expect(screen.queryByText(/el futbol/)).toBeNull();

    await u.press(screen.getAllByRole('button', { name: copy.comun.si })[0]);
    expect(api.cambios()).toEqual([{ metodo: 'POST', ruta: '/personas/P-0031/ficha/6/confirmar', cuerpo: undefined }]);
    await screen.findByText('le gusta bromear y que le hablen derecho');
    await u.press(screen.getByRole('button', { name: copy.comun.no }));
    expect(api.cambios().at(-1)).toEqual({ metodo: 'POST', ruta: '/personas/P-0031/ficha/7/rechazar', cuerpo: undefined });
  });

  test('puede borrar un rasgo confirmado, con confirmación', async () => {
    const api = crearApiFalsa(conFicha());
    await render(
      <ProveedorSesion usuarioInicial={{ id: 'P-0031', rol: 'persona_mayor', etiqueta: 'Don Frank' }}>
        <Navegacion />
      </ProveedorSesion>,
    );
    const u = userEvent.setup();
    await u.press(await screen.findByLabelText(copy.navegacion.ajustes));
    await u.press(screen.getByLabelText(a.ficha));
    await u.press(await screen.findByLabelText(formatear(copy.ficha.borrarEtiqueta, { campo: copy.ficha.campos.trato })));
    await u.press(screen.getByLabelText(copy.ficha.confirmarBorrar.confirmar));
    expect(api.cambios()).toEqual([{ metodo: 'DELETE', ruta: '/personas/P-0031/ficha/1', cuerpo: undefined }]);
    expect(screen.queryByText(copy.ficha.tratos.usted)).toBeNull();
  });
});

describe('Así me gusta platicar · Agregar algo (P20, #44)', () => {
  async function abrirFicha() {
    const api = crearApiFalsa(persona('P-0031', 'Frank', ['compartir_familiar']));
    await render(
      <ProveedorSesion usuarioInicial={{ id: 'P-0031', rol: 'persona_mayor', etiqueta: 'Don Frank' }}>
        <Navegacion />
      </ProveedorSesion>,
    );
    const u = userEvent.setup();
    await u.press(await screen.findByLabelText(copy.navegacion.ajustes));
    await u.press(screen.getByLabelText(a.ficha));
    await u.press(await screen.findByLabelText(copy.ficha.agregar));
    return { u, api };
  }

  test('elige qué quiere contar, lo escribe y queda en su ficha', async () => {
    const { u, api } = await abrirFicha();
    expect(screen.getByText(copy.ficha.agregarPregunta)).toBeOnTheScreen();
    expect(screen.getAllByRole('radio')).toHaveLength(8); // los 8 campos de docs/09
    expect(screen.getByLabelText(copy.ficha.guardar)).toBeDisabled();
    await u.press(screen.getByRole('radio', { name: copy.ficha.campos.temas_que_alegran }));
    await u.type(screen.getByLabelText(formatear(copy.ficha.escribir, { campo: copy.ficha.campos.temas_que_alegran })), '  su viaje a Acapulco ');
    await u.press(screen.getByLabelText(copy.ficha.guardar));
    expect(api.cambios()).toEqual([
      { metodo: 'POST', ruta: '/personas/P-0031/ficha', cuerpo: { campo: 'temas_que_alegran', valor: 'su viaje a Acapulco' } },
    ]);
    expect(await screen.findByText(copy.ficha.agregado)).toBeOnTheScreen();
    expect(screen.getByText('su viaje a Acapulco')).toBeOnTheScreen();
    expect(screen.queryByText(copy.ficha.agregarPregunta)).toBeNull();
  });

  test('«Cómo le hablo» se elige con dos botones, sin escribir', async () => {
    const { u, api } = await abrirFicha();
    await u.press(screen.getByRole('radio', { name: copy.ficha.campos.trato }));
    expect(screen.getByRole('radio', { name: copy.ficha.tratos.usted })).toBeOnTheScreen();
    expect(screen.queryByLabelText(copy.ficha.agregarAyuda)).toBeNull(); // sin caja de texto
    await u.press(screen.getByRole('radio', { name: copy.ficha.tratos['tú'] }));
    await u.press(screen.getByLabelText(copy.ficha.guardar));
    expect(api.cambios()).toEqual([{ metodo: 'POST', ruta: '/personas/P-0031/ficha', cuerpo: { campo: 'trato', valor: 'tú' } }]);
    expect(await screen.findByText(copy.ficha.tratos['tú'])).toBeOnTheScreen();
  });

  test('«Cancelar» no guarda nada', async () => {
    const { u, api } = await abrirFicha();
    await u.press(screen.getByRole('radio', { name: copy.ficha.campos.estilo }));
    await u.type(screen.getByLabelText(formatear(copy.ficha.escribir, { campo: copy.ficha.campos.estilo })), 'le gusta bromear');
    await u.press(screen.getByLabelText(copy.comun.cancelar));
    expect(api.cambios()).toEqual([]);
    expect(screen.getByLabelText(copy.ficha.agregar)).toBeOnTheScreen();
  });
});

test('«Borrar mi historial» desde Ajustes pide dos confirmaciones', async () => {
  const api = crearApiFalsa(carmen());
  const u = await abrirAjustes();
  await u.press(screen.getByLabelText(a.borrarHistorial));
  await u.press(screen.getByLabelText(copy.historial.primerPaso.confirmar));
  expect(api.cambios()).toEqual([]);
  await u.press(await screen.findByLabelText(copy.historial.segundoPaso.confirmar));
  expect(api.cambios()).toEqual([{ metodo: 'DELETE', ruta: '/personas/P-0012/historial', cuerpo: undefined }]);
  expect(await screen.findByText(copy.historial.listo)).toBeOnTheScreen();
});

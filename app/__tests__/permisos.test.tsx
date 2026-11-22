import { render, screen, userEvent } from '@testing-library/react-native';

import type { UsuarioDemo } from '../src/api/client';
import { APP_NAME, copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { crearApiFalsa, permiso, persona } from './apiFalsa';

const p = copy.permisos;
const TODOS_MENOS_UBICACION = [
  'compartir_familiar',
  'medicamentos',
  'escalamiento_coordinacion',
  'aviso_en_crisis',
  'domicilio_emergencia',
] as const;

async function abrirPermisos(usuario: UsuarioDemo) {
  await render(
    <ProveedorSesion usuarioInicial={usuario}>
      <Navegacion />
    </ProveedorSesion>,
  );
  const u = userEvent.setup();
  await u.press(await screen.findByLabelText(copy.navegacion.ajustes));
  await u.press(screen.getByLabelText(copy.ajustes.permisos));
  await screen.findByText(p.tipos.compartir_familiar.explicacion);
  return u;
}

const interruptor = (tipo: keyof typeof p.tipos) => screen.getByRole('switch', { name: p.tipos[tipo].titulo });
const CARMEN: UsuarioDemo = { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen' };

test('muestra un interruptor por permiso, con su estado, y la ubicación queda apagada sin poder activarse', async () => {
  const datos = persona('P-0012', 'Carmen', ['compartir_familiar', 'medicamentos', 'escalamiento_coordinacion', 'aviso_en_crisis']);
  crearApiFalsa(datos);
  await abrirPermisos(CARMEN);
  expect(interruptor('compartir_familiar')).toBeChecked();
  expect(interruptor('domicilio_emergencia')).not.toBeChecked();
  expect(interruptor('ubicacion')).toBeDisabled();
  expect(screen.getAllByText(formatear(p.activoHasta, { fecha: '14 de octubre de 2027' }))).toHaveLength(4);
  expect(screen.getByText(formatear(p.voz.texto, { app: APP_NAME }))).toBeOnTheScreen();
  expect(screen.getByText(p.contacto.titulo)).toBeOnTheScreen();
});

test('Rosa renueva su permiso vencido para compartir con su familia', async () => {
  const datos = persona('P-0021', 'Rosa', []);
  datos.consentimientos[0] = permiso('compartir_familiar', false, {
    otorgado_en: '2025-11-08T09:00:00-06:00',
    vence_en: '2026-11-08T09:00:00-06:00',
  });
  const api = crearApiFalsa(datos);
  const u = await abrirPermisos({ id: 'P-0021', rol: 'persona_mayor', etiqueta: 'Doña Rosa' });
  expect(screen.getByText(formatear(p.vencio, { fecha: '8 de noviembre de 2026' }))).toBeOnTheScreen();
  await u.press(interruptor('compartir_familiar'));
  expect(api.cambios()).toEqual([
    { metodo: 'PUT', ruta: '/personas/P-0021/consentimientos/compartir_familiar', cuerpo: { vigente: true, confirmo_consecuencia: false } },
  ]);
  expect(await screen.findByText(formatear(p.activoHasta, { fecha: '23 de noviembre de 2027' }))).toBeOnTheScreen();
});

test('dejar de compartir pide confirmar; si se arrepiente no cambia nada', async () => {
  const api = crearApiFalsa(persona('P-0012', 'Carmen', [...TODOS_MENOS_UBICACION]));
  const u = await abrirPermisos(CARMEN);
  await u.press(interruptor('compartir_familiar'));
  expect(screen.getByText(p.confirmarCompartir.mensaje)).toBeOnTheScreen();
  await u.press(screen.getByLabelText(p.confirmarCompartir.cancelar));
  expect(api.cambios()).toEqual([]);

  await u.press(interruptor('compartir_familiar'));
  await u.press(screen.getByLabelText(p.confirmarCompartir.confirmar));
  expect(api.cambios()).toEqual([
    { metodo: 'PUT', ruta: '/personas/P-0012/consentimientos/compartir_familiar', cuerpo: { vigente: false, confirmo_consecuencia: false } },
  ]);
  expect(await screen.findByText(formatear(p.apagadoDesde, { fecha: '23 de noviembre de 2026' }))).toBeOnTheScreen();
});

test('quitar el aviso en momentos difíciles: Cochi explica la consecuencia y solo con el segundo sí se retira', async () => {
  const api = crearApiFalsa(persona('P-0031', 'Frank', [...TODOS_MENOS_UBICACION]));
  const u = await abrirPermisos({ id: 'P-0031', rol: 'persona_mayor', etiqueta: 'Don Frank' });
  await u.press(interruptor('aviso_en_crisis'));
  expect(await screen.findByText(p.confirmarCrisis.mensaje)).toBeOnTheScreen();
  await u.press(screen.getByLabelText(p.confirmarCrisis.cancelar));
  expect(interruptor('aviso_en_crisis')).toBeChecked();

  await u.press(interruptor('aviso_en_crisis'));
  await u.press(await screen.findByLabelText(p.confirmarCrisis.confirmar));
  const ruta = '/personas/P-0031/consentimientos/aviso_en_crisis';
  expect(api.cambios()).toEqual([
    { metodo: 'PUT', ruta, cuerpo: { vigente: false, confirmo_consecuencia: false } },
    { metodo: 'PUT', ruta, cuerpo: { vigente: false, confirmo_consecuencia: false } },
    { metodo: 'PUT', ruta, cuerpo: { vigente: false, confirmo_consecuencia: true } },
  ]);
  expect(api.estado.consentimientos.find(c => c.tipo === 'aviso_en_crisis')!.vigente).toBe(false);
});

test('activar el domicilio pide escribirlo; el permiso se activa al guardarlo', async () => {
  const api = crearApiFalsa(persona('P-0012', 'Carmen', ['compartir_familiar']));
  const u = await abrirPermisos(CARMEN);
  await u.press(interruptor('domicilio_emergencia'));
  expect(api.cambios()).toEqual([]);
  await u.type(screen.getByLabelText(p.domicilio.etiqueta), 'Calle Ficticia 12');
  await u.press(screen.getByLabelText(p.domicilio.guardar));
  expect(api.cambios()).toEqual([
    { metodo: 'PUT', ruta: '/personas/P-0012/consentimientos/domicilio_emergencia', cuerpo: { vigente: true, confirmo_consecuencia: false } },
    { metodo: 'PUT', ruta: '/personas/P-0012/domicilio-emergencia', cuerpo: { domicilio: 'Calle Ficticia 12' } },
  ]);
  expect(await screen.findByText(formatear(p.domicilio.registrado, { domicilio: 'Calle Ficticia 12' }))).toBeOnTheScreen();
});

test('contacto para momentos difíciles: un familiar autorizado; Coordinación solo con su aviso activo', async () => {
  const datos = persona('P-0012', 'Carmen', ['compartir_familiar']);
  datos.vinculos = [
    { familiar_id: 'F-LUCIA', nombre_pila: 'Lucía', parentesco: 'hija', estado: 'autorizado', orden: 1, alta_por: 'persona' },
    { familiar_id: 'F-OTRA', nombre_pila: 'Otra', parentesco: 'sobrina', estado: 'invitado', orden: null, alta_por: 'persona' },
  ];
  const api = crearApiFalsa(datos);
  const u = await abrirPermisos(CARMEN);
  expect(screen.getByRole('radio', { name: p.contacto.coordinacion })).toBeDisabled();
  expect(screen.getByText(p.contacto.coordinacionNecesita)).toBeOnTheScreen();
  expect(screen.queryByLabelText(formatear(p.contacto.familiar, { nombre: 'Otra', parentesco: 'sobrina' }))).toBeNull();
  expect(screen.getByRole('radio', { name: p.contacto.ninguno })).toBeChecked();

  await u.press(screen.getByRole('radio', { name: formatear(p.contacto.familiar, { nombre: 'Lucía', parentesco: 'hija' }) }));
  expect(api.cambios()).toEqual([
    { metodo: 'PUT', ruta: '/personas/P-0012/contacto-dificil', cuerpo: { tipo: 'familiar', familiar_id: 'F-LUCIA' } },
  ]);
});

test('cada permiso se puede escuchar', async () => {
  crearApiFalsa(persona('P-0012', 'Carmen', []));
  await abrirPermisos(CARMEN);
  for (const tipo of Object.keys(p.tipos) as (keyof typeof p.tipos)[]) {
    expect(screen.getByLabelText(formatear(copy.escuchar.etiqueta, { tema: p.tipos[tipo].titulo }))).toBeOnTheScreen();
  }
});

test('si el servidor rechaza el cambio, se ve el error en español y no se abre ninguna confirmación', async () => {
  const api = crearApiFalsa(persona('P-0031', 'Frank', [...TODOS_MENOS_UBICACION]));
  const u = await abrirPermisos({ id: 'P-0031', rol: 'persona_mayor', etiqueta: 'Don Frank' });
  api.fallar('/personas/P-0031/consentimientos/aviso_en_crisis', 500);
  await u.press(interruptor('aviso_en_crisis'));
  expect(await screen.findByText(copy.errores.desconocido)).toBeOnTheScreen();
  expect(screen.queryByText(p.confirmarCrisis.mensaje)).toBeNull();
  expect(screen.queryByText('texto del servidor que la app no muestra')).toBeNull();
  expect(interruptor('aviso_en_crisis')).toBeChecked();
});

/**
 * P24 · Contacto único en pantalla, contra la API aislada en modo real:  MODO_E2E=real ./e2e/correr.sh pruebas/p24.spec.ts
 * Rosa (que se registró sola) agrega el teléfono de Lucía, que ya es cuidadora de Carmen: no se crea otro contacto, y
 * Lucía ve la invitación arriba de Alertas y la acepta (#73). Accesibilidad de la tarjeta.
 */
import { expect, test } from '@playwright/test';

import { copy, formatear, medir, textoVisible, tocar, visible, type Hallazgo } from './ayudas';
import { carmenConLucia, datosNuevos } from './correo';

test.skip(process.env.MODO_E2E !== 'real', 'solo contra la API en modo real (MODO_E2E=real)');

const GENERAL = 16;
const ir = (page: import('@playwright/test').Page, etiqueta: string) => tocar(page, `[aria-label="${etiqueta}"]`);

test('Rosa agrega a Lucía (ya cuidadora de Carmen): Lucía ve la invitación y la acepta', async ({ page, request }) => {
  const d = datosNuevos();
  const hallazgos: Hallazgo[] = [];
  await carmenConLucia(request, d);
  const { version } = await (await request.get('/api/cuentas/aviso')).json();
  const rosaTel = `5513${d.tel.slice(4)}`;
  const rosa = await (await request.post('/api/cuentas/registro/persona', {
    data: { nombre: 'Rosa', telefono: rosaTel, pin: '40718263', aviso_version: version },
  })).json();
  const alta = await request.post(`/api/personas/${rosa.usuario.id}/contactos`, {
    data: { nombre_pila: 'Lucy', parentesco: 'sobrina', telefono: d.telCuidador, correo: `lucy${d.tel.slice(-4)}@ejemplo.com` },
    headers: { Authorization: `Bearer ${rosa.token}` },
  });
  expect(alta.status()).toBe(201);
  expect((await alta.json()).familiar_id).not.toMatch(/LUC/i);

  await page.goto('/');
  await ir(page, copy.cuentas.bienvenida.yaTengo);
  await ir(page, copy.cuentas.entrar.otro);
  await visible(page, `[aria-label="${copy.cuentas.entrar.correo}"]`).fill(d.correo);
  await visible(page, `[aria-label="${copy.cuentas.entrar.contrasena}"]`).fill('lucia-clave-ficticia');
  await ir(page, copy.cuentas.entrar.entrar);
  const detalle = formatear(copy.invitaciones.detalle, { nombre: 'Rosa', parentesco: 'sobrina' });
  await expect(textoVisible(page, detalle)).toBeVisible();
  hallazgos.push(...(await medir(page, 'Invitación de otra persona', GENERAL)));
  await ir(page, formatear(copy.invitaciones.aceptarEtiqueta, { nombre: 'Rosa' }));
  await expect(textoVisible(page, formatear(copy.invitaciones.aceptada, { nombre: 'Rosa' }))).toBeVisible();

  // Rosa ya la ve con su nombre de contacto, esperando que ella le dé acceso.
  const vinculos = await (await request.get(`/api/personas/${rosa.usuario.id}/vinculos`, { headers: { Authorization: `Bearer ${rosa.token}` } })).json();
  expect(vinculos.map((v: { nombre_pila: string; estado: string }) => [v.nombre_pila, v.estado])).toEqual([['Lucía', 'aceptado']]);
  test.info().attach('hallazgos', { body: JSON.stringify(hallazgos, null, 2), contentType: 'application/json' });
  expect(hallazgos).toEqual([]);
});

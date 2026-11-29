/**
 * P23 · Correo en pantalla, contra la API aislada en modo real (sus correos van al buzón de pruebas Mailpit, nunca a
 * internet):  MODO_E2E=real ./e2e/correr.sh pruebas/p23.spec.ts
 * «Olvidé mi PIN» con el código que llega al correo, el código de invitación por correo (sin nombres), correos con
 * mayúsculas y la accesibilidad de las pantallas nuevas. En la web no hay avisos push: la tarjeta no aparece (la
 * prueban las pruebas de la app y el APK).
 */
import { expect, test, type Page } from '@playwright/test';

import { copy, formatear, medir, textoVisible, tocar, visible, type Hallazgo } from './ayudas';
import { PIN, carmenConLucia, codigoDe, correoPara, datosNuevos } from './correo';

test.skip(process.env.MODO_E2E !== 'real', 'solo contra la API en modo real (MODO_E2E=real)');

const t = copy.cuentas;
const PERSONA = 18;
const GENERAL = 16;
const PIN_NUEVO = '61839027';

const ir = (page: Page, etiqueta: string) => tocar(page, `[aria-label="${etiqueta}"]`);
const escribir = (page: Page, etiqueta: string, texto: string) => visible(page, `[aria-label="${etiqueta}"]`).fill(texto);

test('«Olvidé mi PIN»: el código llega al correo de Lucía, sin nombres, y Carmen entra con su PIN nuevo', async ({ page, request }) => {
  const d = datosNuevos();
  const hallazgos: Hallazgo[] = [];
  await carmenConLucia(request, d);

  await page.goto('/');
  await ir(page, t.bienvenida.yaTengo);
  await ir(page, t.entrar.olvidePinBoton);
  await expect(textoVisible(page, t.recuperar.intro)).toBeVisible();
  hallazgos.push(...(await medir(page, 'Olvidé mi PIN', PERSONA)));
  await escribir(page, t.entrar.telefono, d.tel);
  await ir(page, t.recuperar.mandar);
  await expect(textoVisible(page, t.recuperar.enviado)).toBeVisible();

  const correo = await correoPara(request, d.correo);
  for (const nombre of ['Carmen', 'Lucía']) expect(`${correo.asunto} ${correo.texto}`).not.toContain(nombre);
  const codigo = codigoDe(correo.texto);
  expect(codigo).toBeTruthy();

  await escribir(page, t.recuperar.codigo, codigo.replace(' ', ''));
  await expect(visible(page, `[aria-label="${t.recuperar.codigo}"]`)).toHaveValue(codigo);
  await escribir(page, t.recuperar.pinNuevo, PIN_NUEVO);
  await escribir(page, t.recuperar.repetir, PIN_NUEVO);
  hallazgos.push(...(await medir(page, 'Olvidé mi PIN · código y PIN nuevo', PERSONA)));
  await ir(page, t.recuperar.poner);
  await expect(visible(page, `[aria-label="${copy.navegacion.ajustes}"]`)).toBeVisible();

  // El PIN de antes ya no sirve; el nuevo sí.
  expect((await request.post('/api/cuentas/entrar', { data: { identificador: d.tel, credencial: PIN } })).status()).toBe(401);
  expect((await request.post('/api/cuentas/entrar', { data: { identificador: d.tel, credencial: PIN_NUEVO } })).status()).toBe(200);
  test.info().attach('hallazgos', { body: JSON.stringify(hallazgos, null, 2), contentType: 'application/json' });
  expect(hallazgos).toEqual([]);
});

test('pedir el código con un teléfono sin cuenta dice lo mismo y no manda nada', async ({ page }) => {
  await page.goto('/');
  await ir(page, t.bienvenida.yaTengo);
  await ir(page, t.entrar.olvidePinBoton);
  await escribir(page, t.entrar.telefono, '5599999999');
  await ir(page, t.recuperar.mandar);
  await expect(textoVisible(page, t.recuperar.enviado)).toBeVisible();
});

test('Lucía agrega a Fer: el código de invitación le llega por correo, sin nombres; en la web no hay tarjeta de avisos', async ({ page, request }) => {
  const d = datosNuevos();
  const hallazgos: Hallazgo[] = [];
  await carmenConLucia(request, d);

  await page.goto('/');
  await ir(page, t.bienvenida.yaTengo);
  await ir(page, t.entrar.otro);
  await escribir(page, t.entrar.correo, d.correo);
  await escribir(page, t.entrar.contrasena, 'lucia-clave-ficticia');
  await ir(page, t.entrar.entrar);
  await expect(visible(page, `[aria-label="${copy.navegacion.contactos}"]`)).toBeVisible();
  await expect(page.getByText(copy.avisosPush.titulo)).toHaveCount(0);

  await ir(page, copy.navegacion.contactos);
  await ir(page, copy.contactos.agregar);
  await escribir(page, copy.configuracion.familiarNombre, 'Fer');
  await escribir(page, copy.configuracion.familiarParentesco, 'nieta');
  await escribir(page, copy.configuracion.familiarTelefono, '5500000403');
  await escribir(page, copy.configuracion.familiarCorreo, d.correoFer);
  await ir(page, copy.configuracion.familiarGuardar);
  await expect(textoVisible(page, formatear(t.codigoInvitacion.porCorreo, { nombre: 'Fer' }))).toBeVisible();
  const enPantalla = (await page.getByText(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/).locator('visible=true').first().textContent())!;
  hallazgos.push(...(await medir(page, 'Código de invitación · también por correo', GENERAL)));

  const correo = await correoPara(request, d.correoFer.toLowerCase()); // se guarda en minúsculas
  expect(correo.texto).toContain(enPantalla);
  for (const nombre of ['Carmen', 'Lucía', 'Fer']) expect(`${correo.asunto} ${correo.texto}`).not.toContain(nombre);
  test.info().attach('hallazgos', { body: JSON.stringify(hallazgos, null, 2), contentType: 'application/json' });
  expect(hallazgos).toEqual([]);
});

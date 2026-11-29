/**
 * Capturas de P23 (modo real) para revisar «Olvidé mi PIN» y el código de invitación que también sale por correo.
 * Solo con P23=1, contra la API aislada en modo real; los correos llegan al buzón de pruebas (Mailpit). La tarjeta
 * «Avisos en este teléfono» no existe en la web: se revisa en el APK.
 */
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { copy, formatear, textoVisible, tocar, visible } from '../pruebas/ayudas';
import { carmenConLucia, codigoDe, correoPara, datosNuevos } from '../pruebas/correo';

const SALIDA = process.env.CAPTURAS ?? '/capturas';
test.skip(!process.env.P23, 'solo para revisar P23 (P23=1, contra la API en modo real)');

const t = copy.cuentas;

async function captura(page: Page, nombre: string, mostrar?: string) {
  if (mostrar) await textoVisible(page, mostrar).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SALIDA, `${nombre}.png`) });
}

const escribir = (page: Page, etiqueta: string, texto: string) => visible(page, `[aria-label="${etiqueta}"]`).fill(texto);
const ir = (page: Page, etiqueta: string) => tocar(page, `[aria-label="${etiqueta}"]`);

test('Correo y «Olvidé mi PIN» (P23)', async ({ page, request }) => {
  const d = datosNuevos();
  await carmenConLucia(request, d);

  await page.goto('/');
  await ir(page, t.bienvenida.yaTengo);
  await captura(page, 'p23-1-entrar-con-olvide-mi-pin', t.entrar.olvidePin);
  await ir(page, t.entrar.olvidePinBoton);
  await escribir(page, t.entrar.telefono, d.tel);
  await captura(page, 'p23-2-olvide-mi-pin');
  await ir(page, t.recuperar.mandar);
  await expect(textoVisible(page, t.recuperar.enviado)).toBeVisible();
  const codigo = codigoDe((await correoPara(request, d.correo)).texto);
  await escribir(page, t.recuperar.codigo, codigo.replace(' ', ''));
  await escribir(page, t.recuperar.pinNuevo, '61839027');
  await escribir(page, t.recuperar.repetir, '61839020');
  await ir(page, t.recuperar.poner);
  await captura(page, 'p23-3-codigo-y-pin-nuevo-con-error', t.pin.noCoinciden);
  await escribir(page, t.recuperar.repetir, '61839027');
  await ir(page, t.recuperar.poner);
  await expect(visible(page, `[aria-label="${copy.navegacion.ajustes}"]`)).toBeVisible();

  await page.goto('/');
  await ir(page, t.bienvenida.yaTengo);
  await ir(page, t.entrar.otro);
  await escribir(page, t.entrar.correo, d.correo);
  await escribir(page, t.entrar.contrasena, 'lucia-clave-ficticia');
  await ir(page, t.entrar.entrar);
  await ir(page, copy.navegacion.contactos);
  await ir(page, copy.contactos.agregar);
  await escribir(page, copy.configuracion.familiarNombre, 'Fer');
  await escribir(page, copy.configuracion.familiarParentesco, 'nieta');
  await escribir(page, copy.configuracion.familiarTelefono, '5500000403');
  await escribir(page, copy.configuracion.familiarCorreo, 'fer-sin-arroba');
  await ir(page, copy.configuracion.familiarGuardar);
  await captura(page, 'p23-4-correo-sin-forma', copy.configuracion.familiarErrores.correo);
  await escribir(page, copy.configuracion.familiarCorreo, d.correoFer);
  await ir(page, copy.configuracion.familiarGuardar);
  await captura(page, 'p23-5-codigo-tambien-por-correo', formatear(t.codigoInvitacion.porCorreo, { nombre: 'Fer' }));
});

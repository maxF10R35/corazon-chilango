/**
 * Capturas de P22 para revisar Mi familia con «Llamar» y «Pedir que me llame» (#55), el teléfono de 10 dígitos (#57)
 * y el acompañamiento después del aviso de crisis (#58). Solo con P22=1, contra la API aislada de las pruebas (demo).
 */
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { abrirApp, copy, entrarComo, formatear, platicar, reiniciar, textoVisible, tocar, visible } from '../pruebas/ayudas';

const SALIDA = process.env.CAPTURAS ?? '/capturas';
test.skip(!process.env.P22, 'solo para revisar P22 (P22=1)');

async function captura(page: Page, nombre: string, mostrar?: string) {
  if (mostrar) await textoVisible(page, mostrar).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SALIDA, `${nombre}.png`) });
}

const ir = (page: Page, etiqueta: string) => tocar(page, `[aria-label="${etiqueta}"]`);
const t = copy.miFamilia;

test('P22', async ({ page, request }) => {
  await reiniciar(request);
  await abrirApp(page);
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await ir(page, copy.navegacion.miFamilia);
  await captura(page, 'p22-1-mi-familia', formatear(t.pedirLlamada, { nombre: 'Lucía' }));
  await ir(page, formatear(t.pedirLlamada, { nombre: 'Lucía' }));
  await captura(page, 'p22-2-confirmar-llamada');
  await ir(page, t.confirmarLlamada.confirmar);
  await expect(textoVisible(page, formatear(t.llamadaPedida, { nombre: 'Lucía' }))).toBeVisible();
  await captura(page, 'p22-3-llamada-pedida', formatear(t.llamadaPedida, { nombre: 'Lucía' }));

  await ir(page, copy.navegacion.platicar);
  await platicar(page, ['A veces quisiera ya no estar vivo', 'No sé', 'Sigo aquí'], false);
  await captura(page, 'p22-4-acompanamiento');

  await entrarComo(page, 'Lucía (hija de Carmen)');
  await ir(page, copy.navegacion.contactos);
  await ir(page, copy.contactos.agregar);
  await visible(page, `[aria-label="${copy.configuracion.familiarTelefono}"]`).fill('0312345678');
  await ir(page, copy.configuracion.familiarGuardar);
  await captura(page, 'p22-5-telefono-con-0', copy.configuracion.familiarErrores.telefono);
});

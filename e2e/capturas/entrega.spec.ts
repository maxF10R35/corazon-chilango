/**
 * Las tres capturas principales del documento «Funcionamiento lógico» (entregas/, 26/11). Solo corre con ENTREGA=1:
 * así `playwright.capturas.config.ts` sigue generando únicamente las del manual. Todo es ficticio.
 *
 * La API de pruebas no tiene servicio de voz. Para que la plática se vea como en el APK con el servicio prendido, se
 * contesta `GET /voz/estado` como lo haría con el servicio arriba; la voz de Cochi responde 503 y la app usa la voz
 * del aparato. No cambia nada más de la pantalla.
 */
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { abrirApp, copy, entrarComo, formatear, platicar, reiniciar, textoVisible, tocar } from '../pruebas/ayudas';

const SALIDA = process.env.CAPTURAS ?? '/capturas';
test.skip(!process.env.ENTREGA, 'solo para el documento de entregas (ENTREGA=1)');

async function captura(page: Page, nombre: string) {
  await page.waitForTimeout(700); // fuentes y animaciones cortas
  await page.screenshot({ path: join(SALIDA, `${nombre}.png`) });
}

test.beforeEach(async ({ request, page }) => {
  await page.route('**/voz/estado', ruta =>
    ruta.fulfill({ json: { voz_a_texto: true, voz_de_cochi: true, voces: ['dora', 'alex'] } }),
  );
  await page.route('**/voz/cochi', ruta => ruta.fulfill({ status: 503, json: { detail: 'sin voz en las pruebas' } }));
  await reiniciar(request);
  await abrirApp(page);
});

test('Plática de Carmen y resumen de Lucía', async ({ page }) => {
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await platicar(page, ['Amanecí tranquila, salí a caminar al jardín.'], false);
  await expect(textoVisible(page, /plantas/)).toBeVisible();
  await captura(page, 'entrega-platica');
  await tocar(page, `[aria-label="${copy.conversacion.terminar}"]`);
  await entrarComo(page, 'Lucía (hija de Carmen)');
  await tocar(page, `[aria-label="${copy.navegacion.panelFamiliar}"]`);
  await expect(textoVisible(page, copy.familiar.semana)).toBeVisible();
  await captura(page, 'entrega-resumen');
});

test('Alerta de Luis que recibe Ana', async ({ page }) => {
  await entrarComo(page, 'Don Luis (persona mayor)');
  await platicar(page, ['Me siento solo, nadie me visita.']);
  await expect(textoVisible(page, formatear(copy.fijos.bannerR2, { familiar: 'Ana' }))).toBeVisible();
  await entrarComo(page, 'Ana (hija de Luis)');
  await expect(textoVisible(page, formatear(copy.alertas.venceEn, { tiempo: '6 h' }))).toBeVisible();
  await captura(page, 'entrega-alerta');
});

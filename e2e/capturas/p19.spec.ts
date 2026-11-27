/**
 * Capturas de P19 para revisar la persona mayor: «Platicar» más simple, Ajustes y «Mis medicamentos» con una propuesta
 * de su familiar (solo con P19=1). Contra la API aislada de las pruebas.
 */
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { abrirApp, copy, entrarComo, reiniciar, textoVisible, tocar } from '../pruebas/ayudas';

const SALIDA = process.env.CAPTURAS ?? '/capturas';
test.skip(!process.env.P19, 'solo para revisar P19 (P19=1)');

async function captura(page: Page, nombre: string, mostrar?: string) {
  if (mostrar) await textoVisible(page, mostrar).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SALIDA, `${nombre}.png`) });
}

test('Persona mayor (P19)', async ({ page, request }) => {
  await reiniciar(request);
  await request.post('/api/personas/P-0012/medicamentos', { data: { nombre: 'Metformina', hora: '14:00' }, headers: { 'X-Demo-User': 'F-LUCIA' } });
  await abrirApp(page);
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await captura(page, 'p19-1-platicar');
  await tocar(page, `[aria-label="${copy.navegacion.ajustes}"]`);
  await captura(page, 'p19-2-ajustes');
  await tocar(page, `[aria-label="${copy.ajustes.medicamentos}"]`);
  await expect(textoVisible(page, copy.medicamentos.intro)).toBeVisible();
  await captura(page, 'p19-3-medicamentos');
  await captura(page, 'p19-4-medicamentos-lista', copy.medicamentos.agregar);
  await tocar(page, `[aria-label="${copy.medicamentos.agregar}"]`);
  await captura(page, 'p19-5-agregar', copy.medicamentos.guardar);
});

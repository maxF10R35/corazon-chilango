/**
 * Capturas de P19 para revisar la persona mayor («Platicar» más simple, Ajustes y «Mis medicamentos» con una propuesta
 * de su familiar) y el familiar (Panel con gráficas, Eventos y «Proponer un medicamento»). Solo con P19=1, contra la
 * API aislada de las pruebas.
 */
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { abrirApp, copy, entrarComo, formatear, platicarPorApi, reiniciar, textoVisible, tocar } from '../pruebas/ayudas';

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

test('Familiar (P19)', async ({ page, request }) => {
  await reiniciar(request);
  await platicarPorApi(request, 'P-0012', 'Amanecí tranquila, salí a caminar al jardín.');
  await request.post('/api/personas/P-0012/medicamentos', { data: { nombre: 'Metformina', hora: '14:00' }, headers: { 'X-Demo-User': 'F-LUCIA' } });
  await abrirApp(page);
  await entrarComo(page, 'Lucía (hija de Carmen)');
  await tocar(page, `[aria-label="${copy.navegacion.panelFamiliar}"]`);
  await expect(textoVisible(page, copy.panelFamiliar.senales.titulo)).toBeVisible();
  await captura(page, 'p19-6-panel');
  await page.getByLabel(/^Semana del .+\. Toque para ver cada día\.$/).first().click();
  await captura(page, 'p19-7-panel-semana-abierta', copy.familiar.semana);
  await captura(page, 'p19-8-panel-continuidad', copy.familiar.habitual);
  await captura(page, 'p19-9-panel-habitual', copy.panelFamiliar.ayudo.titulo);
  await captura(page, 'p19-10-panel-medicamentos', copy.panelFamiliar.medicamentos.proponer);
  await tocar(page, `[aria-label="${formatear(copy.panelFamiliar.eventos, { nombre: 'Carmen' })}"]`);
  await expect(textoVisible(page, copy.eventos.intro)).toBeVisible();
  await captura(page, 'p19-11-eventos');
  await tocar(page, `[aria-label="${copy.ajustes.volver}"]`);
  await tocar(page, `[aria-label="${copy.panelFamiliar.medicamentos.proponer}"]`);
  await captura(page, 'p19-12-proponer');
});

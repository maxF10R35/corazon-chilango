/**
 * Capturas de P18 para revisar la pantalla de Administración y el aviso de IA (solo con P18=1). Contra la API
 * aislada de las pruebas; el aviso de IA se muestra contestando el inicio de la plática como lo haría la API con IA.
 */
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { ASSISTANT_NAME, abrirApp, copy, entrarComo, formatear, reiniciar, textoVisible, tocar, visible } from '../pruebas/ayudas';

const SALIDA = process.env.CAPTURAS ?? '/capturas';
const t = copy.administracion;
test.skip(!process.env.P18, 'solo para revisar P18 (P18=1)');

async function captura(page: Page, nombre: string, mostrar?: string) {
  if (mostrar) await textoVisible(page, mostrar).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SALIDA, `${nombre}.png`) });
}

test.beforeEach(async ({ request, page }) => {
  await reiniciar(request);
  await abrirApp(page);
});

test('Administración', async ({ page }) => {
  await tocar(page, `[aria-label="${copy.entrada.administracion}"]`);
  await visible(page, `[aria-label="${t.entrar.etiqueta}"]`).fill('equivocada');
  await tocar(page, `[aria-label="${t.entrar.boton}"]`);
  await expect(textoVisible(page, formatear(t.entrar.incorrecta, { n: 2 }))).toBeVisible();
  await captura(page, 'p18-1-entrar');
  await visible(page, `[aria-label="${t.entrar.etiqueta}"]`).fill('clave-e2e');
  await tocar(page, `[aria-label="${t.entrar.boton}"]`);
  await expect(textoVisible(page, t.nota)).toBeVisible();
  await captura(page, 'p18-2-servicios');
  const nombre = formatear(t.interruptores.cochi_ia, { asistente: ASSISTANT_NAME });
  await tocar(page, `[role="switch"][aria-label="${nombre}"]`);
  await captura(page, 'p18-3-confirmar');
  await tocar(page, `[aria-label="${t.interruptores.prender.confirmar}"]`);
  await expect(visible(page, `[role="switch"][aria-label="${nombre}"]`)).toContainText(copy.permisos.activo);
  await captura(page, 'p18-4-interruptores', t.interruptores.historial);
  await captura(page, 'p18-5-uso', t.uso.titulo);
  await captura(page, 'p18-6-parametros', t.parametros.titulo);
});

test('Aviso de IA a la persona', async ({ page }) => {
  await page.route('**/api/sesiones/iniciar', async ruta => {
    const respuesta = await ruta.fetch();
    await ruta.fulfill({ response: respuesta, json: { ...(await respuesta.json()), ia_cochi: true, ia_clasificador: true } });
  });
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await tocar(page, `[aria-label="${formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })}"]`);
  await expect(textoVisible(page, formatear(copy.conversacion.avisoIA, { asistente: ASSISTANT_NAME }))).toBeVisible();
  await captura(page, 'p18-7-aviso-ia');
  await tocar(page, `[aria-label="${formatear(copy.conversacion.avisoIAEtiqueta, { asistente: ASSISTANT_NAME })}"]`);
  await captura(page, 'p18-8-aviso-ia-abierto');
});

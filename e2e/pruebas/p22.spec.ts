/**
 * P22 · Ajustes de la prueba en modo real, en pantalla contra la demo aislada: «Llamar» y «Pedir que me llame» en Mi
 * familia (#55), un celular cualquiera de 10 dígitos (#57) y el acompañamiento después del aviso de crisis (#58). La
 * actualización deslizando (#56) no se puede hacer con el ratón en la web: la prueban las pruebas de la app.
 */
import { expect, test, type Page } from '@playwright/test';

import { ASSISTANT_NAME, abrirApp, copy, entrarComo, formatear, platicar, reiniciar, textoVisible, tocar, visible } from './ayudas';

const t = copy.miFamilia;
const ir = (page: Page, etiqueta: string) => tocar(page, `[aria-label="${etiqueta}"]`);

test.beforeEach(async ({ request, page }) => {
  await reiniciar(request);
  await abrirApp(page);
});

test('#55 · Carmen ve «Llamar» y pide a Lucía que le llame; a Lucía le llega el aviso', async ({ page, request }) => {
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await ir(page, copy.navegacion.miFamilia);
  await expect(visible(page, `[aria-label="${formatear(t.llamarEtiqueta, { nombre: 'Lucía', telefono: '55 0000 0101' })}"]`)).toBeVisible();
  await ir(page, formatear(t.pedirLlamada, { nombre: 'Lucía' }));
  await expect(textoVisible(page, formatear(t.confirmarLlamada.titulo, { nombre: 'Lucía' }))).toBeVisible();
  await ir(page, t.confirmarLlamada.confirmar);
  await expect(textoVisible(page, formatear(t.llamadaPedida, { nombre: 'Lucía' }))).toBeVisible();
  const { alertas } = await (await request.get('/api/alertas', { headers: { 'X-Demo-User': 'F-LUCIA' } })).json();
  expect(alertas.map((a: { regla: string }) => a.regla)).toContain('R1');
});

test('#57 · Lucía agrega un contacto con un celular cualquiera de 10 dígitos', async ({ page, request }) => {
  const f = copy.configuracion;
  await entrarComo(page, 'Lucía (hija de Carmen)');
  await ir(page, copy.navegacion.contactos);
  await ir(page, copy.contactos.agregar);
  await visible(page, `[aria-label="${f.familiarNombre}"]`).fill('Fer');
  await visible(page, `[aria-label="${f.familiarParentesco}"]`).fill('nieta');
  await visible(page, `[aria-label="${f.familiarTelefono}"]`).fill('3312345678');
  await visible(page, `[aria-label="${f.familiarCorreo}"]`).fill('fer@ejemplo.com');
  await ir(page, f.familiarGuardar);
  await expect(textoVisible(page, formatear(copy.contactos.listo, { contacto: 'Fer', nombre: 'Carmen' }))).toBeVisible();
  const vinculos = await (await request.get('/api/personas/P-0012/vinculos', { headers: { 'X-Demo-User': 'F-LUCIA' } })).json();
  expect(vinculos.map((v: { nombre_pila: string }) => v.nombre_pila)).toContain('Fer');
});

test('#58 · después del aviso de crisis, Cochi acompaña con frases distintas, sin repetir la misma respuesta', async ({ page }) => {
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await platicar(page, ['A veces quisiera ya no estar vivo', 'No sé', 'Sigo aquí'], false);
  const cochi = page.getByLabel(new RegExp(`^${ASSISTANT_NAME} dice: `)).locator('visible=true');
  const textos = await cochi.allTextContents();
  const ultimas = textos.slice(-2);
  expect(ultimas[0]).not.toEqual(ultimas[1]);
  expect(ultimas.join(' ')).toContain('Gracias por seguir platicando conmigo');
  expect(ultimas.join(' ')).toContain('Aquí sigo con usted');
});

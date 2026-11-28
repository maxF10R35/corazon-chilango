/**
 * Capturas de P20 para revisar la hora escrita (#41), el teléfono de 10 dígitos (#42) y «Agregar algo» / «Proponer
 * algo» en la ficha (#44). Solo con P20=1, contra la API aislada de las pruebas.
 */
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { abrirApp, copy, entrarComo, formatear, reiniciar, textoVisible, tocar, visible } from '../pruebas/ayudas';

const SALIDA = process.env.CAPTURAS ?? '/capturas';
test.skip(!process.env.P20, 'solo para revisar P20 (P20=1)');

async function captura(page: Page, nombre: string, mostrar?: string) {
  if (mostrar) await textoVisible(page, mostrar).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SALIDA, `${nombre}.png`) });
}

async function teclear(page: Page, etiqueta: string, texto: string) {
  const campo = visible(page, `[aria-label="${etiqueta}"]`);
  await campo.fill('');
  await campo.pressSequentially(texto);
}

const ir = (page: Page, etiqueta: string) => tocar(page, `[aria-label="${etiqueta}"]`);

test('Persona mayor (P20)', async ({ page, request }) => {
  await reiniciar(request);
  await request.post('/api/personas/P-0012/ficha', { data: { campo: 'estilo', valor: 'le gusta platicar de sus plantas' }, headers: { 'X-Demo-User': 'F-LUCIA' } });
  await abrirApp(page);
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await ir(page, copy.navegacion.ajustes);
  await ir(page, copy.ajustes.medicamentos);
  await ir(page, copy.medicamentos.agregar);
  await teclear(page, copy.medicamentos.nombre, 'Vitamina D');
  await teclear(page, copy.medicamentos.horaCampo, '1930');
  await captura(page, 'p20-1-hora-escrita', copy.medicamentos.horaBotones);
  await teclear(page, copy.medicamentos.horaCampo, '2575');
  await captura(page, 'p20-2-hora-no-existe', copy.medicamentos.errores.horaNoExiste);
  await ir(page, copy.ajustes.volver);
  await ir(page, copy.ajustes.ficha);
  await expect(textoVisible(page, copy.ficha.intro)).toBeVisible();
  await captura(page, 'p20-3-ficha-con-propuesta');
  await ir(page, copy.ficha.agregar);
  await captura(page, 'p20-4-agregar-algo', copy.ficha.agregarPregunta);
  await tocar(page, `[role="radio"][aria-label="${copy.ficha.campos.temas_que_alegran}"]`);
  await teclear(page, formatear(copy.ficha.escribir, { campo: copy.ficha.campos.temas_que_alegran }), 'su viaje a Acapulco');
  await captura(page, 'p20-5-agregar-escrito', copy.ficha.agregarAyuda);
  await tocar(page, `[role="radio"][aria-label="${copy.ficha.campos.trato}"]`);
  await captura(page, 'p20-6-agregar-trato', copy.ficha.tratos.usted);
});

test('Familiar (P20)', async ({ page, request }) => {
  await reiniciar(request);
  await abrirApp(page);
  await entrarComo(page, 'Lucía (hija de Carmen)');
  const f = copy.configuracion;
  await ir(page, copy.navegacion.contactos);
  await ir(page, copy.contactos.agregar);
  await teclear(page, f.familiarNombre, 'Fer');
  await teclear(page, f.familiarParentesco, 'nieta');
  await teclear(page, f.familiarTelefono, '55000004');
  await ir(page, f.familiarGuardar);
  await captura(page, 'p20-7-telefono-faltan', formatear(f.familiarErrores.telefonoFaltan, { n: 2 }));
  await ir(page, copy.ajustes.volver);
  await ir(page, copy.navegacion.panelFamiliar);
  await ir(page, formatear(copy.fichaFamiliar.abrir, { nombre: 'Carmen' }));
  await ir(page, copy.fichaFamiliar.proponer);
  await tocar(page, `[role="radio"][aria-label="${copy.fichaFamiliar.campos.temas_sensibles}"]`);
  await teclear(page, formatear(copy.ficha.escribir, { campo: copy.fichaFamiliar.campos.temas_sensibles }), 'la venta de su casa');
  await captura(page, 'p20-8-proponer-algo', copy.fichaFamiliar.guardar);
  await ir(page, copy.fichaFamiliar.guardar);
  await captura(page, 'p20-9-propuesto', formatear(copy.fichaFamiliar.propuesto, { nombre: 'Carmen' }));
});

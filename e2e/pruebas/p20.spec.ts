/**
 * P20 · Ajustes del celular, en pantalla contra la API aislada: la hora del medicamento escrita a mano (#41), un
 * contacto nuevo con 10 dígitos (#42) y agregar o proponer algo en la ficha (#44). El teclado (#43) solo se comprueba
 * en el APK: en el navegador no hay teclado que tape la pantalla.
 */
import { expect, test, type Page } from '@playwright/test';

import { ASSISTANT_NAME, abrirApp, copy, entrarComo, formatear, reiniciar, textoVisible, tocar, visible } from './ayudas';

const CARMEN = { 'X-Demo-User': 'P-0012' };
const m = copy.medicamentos;

async function irA(page: Page, etiqueta: string) {
  await tocar(page, `[aria-label="${etiqueta}"]`);
}

/** Escribe tecla por tecla, como en el teléfono (la hora pone sus «:» mientras se teclea). */
async function teclear(page: Page, etiqueta: string, texto: string) {
  const campo = visible(page, `[aria-label="${etiqueta}"]`);
  await campo.fill('');
  await campo.pressSequentially(texto);
}

test.beforeEach(async ({ request, page }) => {
  await reiniciar(request);
  await abrirApp(page);
});

test('#41 · Carmen escribe la hora de un medicamento y la ajusta con un botón', async ({ page, request }) => {
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await irA(page, copy.navegacion.ajustes);
  await irA(page, copy.ajustes.medicamentos);
  await irA(page, m.agregar);
  await teclear(page, m.nombre, 'Vitamina D');
  await teclear(page, m.horaCampo, '2575');
  await expect(textoVisible(page, m.errores.horaNoExiste)).toBeVisible();
  await expect(visible(page, `[aria-label="${m.guardar}"]`)).toHaveAttribute('aria-disabled', 'true');
  await teclear(page, m.horaCampo, '1930');
  await expect(visible(page, `[aria-label="${m.horaCampo}"]`)).toHaveValue('19:30');
  await irA(page, m.masMinutosEtiqueta);
  await expect(visible(page, `[aria-label="${m.horaCampo}"]`)).toHaveValue('19:45');
  await irA(page, m.guardar);
  await expect(textoVisible(page, formatear(m.agregado, { nombre: 'Vitamina D', hora: '19:45' }))).toBeVisible();
  const { medicamentos } = await (await request.get('/api/personas/P-0012/medicamentos', { headers: CARMEN })).json();
  expect(medicamentos).toContainEqual(expect.objectContaining({ nombre: 'Vitamina D', hora: '19:45', estado: 'activo' }));
});

test('#42 · Lucía agrega un contacto escribiendo solo los 10 dígitos', async ({ page, request }) => {
  const f = copy.configuracion;
  await entrarComo(page, 'Lucía (hija de Carmen)');
  await irA(page, copy.navegacion.contactos);
  await irA(page, copy.contactos.agregar);
  await teclear(page, f.familiarNombre, 'Fer');
  await teclear(page, f.familiarParentesco, 'nieta');
  await teclear(page, f.familiarTelefono, '55 0000 04');
  await expect(visible(page, `[aria-label="${f.familiarTelefono}"]`)).toHaveValue('55000004'); // sin espacios
  await teclear(page, f.familiarCorreo, 'fer@ejemplo.com');
  await irA(page, f.familiarGuardar);
  await expect(textoVisible(page, formatear(f.familiarErrores.telefonoFaltan, { n: 2 }))).toBeVisible();
  await teclear(page, f.familiarTelefono, '5500000403');
  await irA(page, f.familiarGuardar);
  await expect(textoVisible(page, formatear(copy.contactos.listo, { contacto: 'Fer', nombre: 'Carmen' }))).toBeVisible();
  const enlaces = await (await request.get('/api/demo/enlaces', { headers: { 'X-Demo-User': 'DEMO' } })).json();
  expect(enlaces.map((e: { correo: string }) => e.correo)).toContain('fer@ejemplo.com');
});

test('#44 · Carmen agrega cómo le gusta que le llamen y Cochi la saluda así', async ({ page, request }) => {
  const t = copy.ficha;
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await irA(page, copy.navegacion.ajustes);
  await irA(page, copy.ajustes.ficha);
  await irA(page, t.agregar);
  await tocar(page, `[role="radio"][aria-label="${t.campos.nombre_preferido}"]`);
  await teclear(page, formatear(t.escribir, { campo: t.campos.nombre_preferido }), 'Carmencita');
  await irA(page, t.guardar);
  await expect(textoVisible(page, t.agregado)).toBeVisible();
  await expect(textoVisible(page, 'Carmencita')).toBeVisible();
  const sesion = await (await request.post('/api/sesiones/iniciar', { headers: CARMEN })).json();
  expect(sesion.saludo).toContain('Carmencita');
  await request.post(`/api/sesiones/${sesion.sesion_id}/terminar`, { headers: CARMEN });
});

test('#44 · Lucía propone algo y solo cuenta cuando Carmen dice «Sí»', async ({ page, request }) => {
  const t = copy.fichaFamiliar;
  await entrarComo(page, 'Lucía (hija de Carmen)');
  await irA(page, copy.navegacion.panelFamiliar);
  await irA(page, formatear(t.abrir, { nombre: 'Carmen' }));
  await irA(page, t.proponer);
  await tocar(page, `[role="radio"][aria-label="${t.campos.temas_que_alegran}"]`);
  await teclear(page, formatear(copy.ficha.escribir, { campo: t.campos.temas_que_alegran }), 'su jardín');
  await irA(page, t.guardar);
  await expect(textoVisible(page, formatear(t.propuesto, { nombre: 'Carmen' }))).toBeVisible();
  await expect(textoVisible(page, formatear(t.estados.editado, { nombre: 'Carmen', asistente: ASSISTANT_NAME }))).toBeVisible();

  const ficha = async () => (await (await request.get('/api/personas/P-0012/ficha', { headers: CARMEN })).json()) as { valor: string; estado: string }[];
  expect((await ficha()).find(r => r.valor === 'su jardín')?.estado).toBe('propuesto');

  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await irA(page, copy.navegacion.ajustes);
  await irA(page, copy.ajustes.ficha);
  const pregunta = formatear(copy.ficha.pregunta, { campo: copy.ficha.campos.temas_que_alegran, valor: 'su jardín' });
  await expect(textoVisible(page, pregunta)).toBeVisible();
  await tocar(page, `[role="button"][aria-label="${copy.comun.si}"]`);
  await expect.poll(async () => (await ficha()).find(r => r.valor === 'su jardín')?.estado).toBe('confirmado');
});

/**
 * Capturas para docs/MANUAL_DEMO.md (P11). Cada escenario de docs/05 empieza con los datos reiniciados y guarda
 * una imagen por paso, con el nombre que usa el marcador [captura: …] del manual. Todo es ficticio.
 */
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import {
  ASSISTANT_NAME,
  abrirApp,
  abrirPanel,
  copy,
  entrarComo,
  formatear,
  platicar,
  reiniciar,
  textoVisible,
  tocar,
  visible,
} from '../pruebas/ayudas';

const SALIDA = process.env.CAPTURAS ?? '/capturas';
const p = copy.panel;
const a = copy.alertas;
const c = copy.coordinacion;

/** `mostrar`: texto que debe quedar a la vista, o `{ etiqueta }` de un botón que debe quedar a la vista. */
async function captura(page: Page, nombre: string, mostrar?: string | RegExp | { etiqueta: string }) {
  if (mostrar && typeof mostrar === 'object' && 'etiqueta' in mostrar) {
    await page.getByLabel(mostrar.etiqueta).locator('visible=true').first().scrollIntoViewIfNeeded();
  } else if (mostrar) await textoVisible(page, mostrar).scrollIntoViewIfNeeded();
  else await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500); // que terminen fuentes y animaciones cortas
  await page.screenshot({ path: join(SALIDA, `${nombre}.png`) });
}

async function cerrarPanel(page: Page) {
  await tocar(page, `[aria-label="${copy.ajustes.volver}"]`);
}

test.beforeEach(async ({ request, page }) => {
  await reiniciar(request);
  await abrirApp(page);
});

test('Arranque · entrada y Panel de demo', async ({ page }) => {
  await captura(page, '00-entrada');
  await abrirPanel(page);
  await captura(page, '01-panel-reloj');
  await captura(page, '02-panel-usuarios', { etiqueta: formatear(p.cambiarA, { etiqueta: 'Lucía (hija de Carmen)' }) });
});

test('Escenario 1 · Carmen', async ({ page }) => {
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await captura(page, 'e1-carmen-inicio');
  await platicar(page, ['Amanecí tranquila, salí a caminar al jardín.'], false);
  await expect(textoVisible(page, /plantas/)).toBeVisible();
  await captura(page, 'e1-platica', /plantas/);
  await visible(page, `[aria-label="${copy.conversacion.terminar}"]`).click();
  await expect(textoVisible(page, new RegExp(copy.fijos.cierreSesion))).toBeVisible();
  await captura(page, 'e1-cierre', new RegExp(copy.fijos.cierreSesion));
  await entrarComo(page, 'Lucía (hija de Carmen)');
  await tocar(page, `[aria-label="${copy.navegacion.panelFamiliar}"]`);
  await expect(textoVisible(page, copy.familiar.semana)).toBeVisible();
  await captura(page, 'e1-lucia-resumen');
  await abrirPanel(page);
  await page.getByLabel(p.bitacora.vistas.sesiones, { exact: true }).click();
  await captura(page, 'e1-bitacora-platicas', p.bitacora.reglaNinguna);
});

test('Escenario 2 · Luis, Ana, Marco y Coordinación', async ({ page }) => {
  await entrarComo(page, 'Don Luis (persona mayor)');
  await platicar(page, ['Me siento solo, nadie me visita.']);
  await expect(textoVisible(page, formatear(copy.fijos.bannerR2, { familiar: 'Ana' }))).toBeVisible();
  await captura(page, 'e2-luis-banner');
  await entrarComo(page, 'Ana (hija de Luis)');
  await expect(textoVisible(page, formatear(a.venceEn, { tiempo: '6 h' }))).toBeVisible();
  await captura(page, 'e2-ana-notificada');
  await abrirPanel(page);
  await page.getByLabel(p.proximo).click();
  await expect(textoVisible(page, formatear(p.ahora, { hora: 'lun 23 nov, 15:00' }))).toBeVisible();
  await captura(page, 'e2-panel-proximo-vencimiento');
  await cerrarPanel(page);
  await expect(textoVisible(page, formatear(a.laTiene, { nombre: 'Marco' }))).toBeVisible();
  await captura(page, 'e2-ana-sin-respuesta');
  await entrarComo(page, 'Marco (vecino de Luis, contacto 2)');
  await expect(textoVisible(page, formatear(a.venceEn, { tiempo: '5 h' }))).toBeVisible();
  await captura(page, 'e2-marco');
  await abrirPanel(page);
  await page.getByLabel(p.proximo).click();
  await expect(textoVisible(page, formatear(p.ahora, { hora: 'lun 23 nov, 20:00' }))).toBeVisible();
  await page.getByLabel(formatear(p.cambiarA, { etiqueta: 'Coordinación CC' })).click();
  await expect(textoVisible(page, formatear(c.persona, { nombre: 'Luis', id: 'P-0007' }))).toBeVisible();
  await captura(page, 'e2-coordinacion-pendientes');
  await page.getByLabel(formatear(c.abrirEtiqueta, { nombre: 'Luis' })).click();
  await page.getByLabel(c.nota, { exact: true }).fill('Llamé a Don Luis, platicamos; su sobrino lo visitará el sábado');
  await captura(page, 'e2-coordinacion-detalle', c.queHizo);
  await page.getByLabel(c.atendida, { exact: true }).click();
  await expect(textoVisible(page, /quedó como «Atendida»/)).toBeVisible();
  await captura(page, 'e2-atendida');
  await abrirPanel(page);
  await page.getByLabel(formatear(p.bitacora.filtro, { id: 1, regla: 'R2', persona: 'Don Luis' })).click();
  await captura(page, 'e2-bitacora-historial', formatear(p.bitacora.creada, { a: 'Nueva' }));
});

test('Escenario 3 · Rosa y Elena', async ({ page }) => {
  await entrarComo(page, 'Doña Rosa (persona mayor, permiso vencido)');
  await platicar(page, ['Hoy me siento triste, nadie me visita'], false);
  await captura(page, 'e3-rosa-sin-guardar');
  await visible(page, `[aria-label="${copy.conversacion.terminar}"]`).click();
  await expect(textoVisible(page, new RegExp(copy.fijos.sinConsentimiento))).toBeVisible();
  await captura(page, 'e3-rosa-cierre', new RegExp(copy.fijos.sinConsentimiento));
  await entrarComo(page, 'Elena (hija de Rosa, permiso vencido)');
  await expect(textoVisible(page, /Solo Rosa puede renovarlo/)).toBeVisible();
  await captura(page, 'e3-elena-aviso');
});

test('Escenario 4 · Carmen deja de compartir', async ({ page }) => {
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await platicar(page, ['Avísale a mi hija que me hable.'], false);
  await expect(textoVisible(page, formatear(copy.fijos.bannerR1, { familiar: 'Lucía' }))).toBeVisible();
  await captura(page, 'e4-banner-r1');
  await visible(page, `[aria-label="${copy.conversacion.terminar}"]`).click();
  await tocar(page, `[aria-label="${copy.ajustes.volver}"]`);
  await tocar(page, `[aria-label="${copy.navegacion.ajustes}"]`);
  await tocar(page, `[aria-label="${copy.ajustes.dejarDeCompartir}"]`);
  await expect(page.getByLabel(copy.permisos.confirmarCompartir.confirmar, { exact: true })).toBeVisible();
  await captura(page, 'e4-confirmar-dejar-de-compartir');
  await page.getByLabel(copy.permisos.confirmarCompartir.confirmar, { exact: true }).click();
  await page.getByLabel(copy.historial.preguntaTrasRevocar.cancelar, { exact: true }).click();
  await entrarComo(page, 'Lucía (hija de Carmen)');
  await expect(textoVisible(page, /dejó de compartir/)).toBeVisible();
  await captura(page, 'e4-lucia-revocacion');
});

test('Escenario 5 · Roberto y Luis', async ({ page }) => {
  await entrarComo(page, 'Roberto (sobrino de Luis, solicitud pendiente)');
  await expect(textoVisible(page, copy.familiar.pendiente)).toBeVisible();
  await captura(page, 'e5-roberto-pendiente');
  await entrarComo(page, 'Don Luis (persona mayor)');
  await tocar(page, `[aria-label="${copy.navegacion.miFamilia}"]`);
  const solicitud = formatear(copy.miFamilia.pidioVer, { nombre: 'Roberto', parentesco: 'sobrino' });
  await expect(textoVisible(page, solicitud)).toBeVisible();
  await captura(page, 'e5-luis-solicitud', { etiqueta: formatear(copy.miFamilia.aprobarEtiqueta, { nombre: 'Roberto' }) });
  await page.getByLabel(formatear(copy.miFamilia.aprobarEtiqueta, { nombre: 'Roberto' })).click();
  await page.getByLabel(copy.permisos.contacto.ofrecer.cancelar).last().click(); // #72: «Ahora no»
  await entrarComo(page, 'Roberto (sobrino de Luis, solicitud pendiente)');
  await expect(visible(page, `[aria-label="${copy.navegacion.alertas}"]`)).toBeVisible();
  await captura(page, 'e5-roberto-alertas');
});

test('Escenario 6 · Frank en crisis y el aviso a Toño', async ({ page }) => {
  await entrarComo(page, 'Don Frank (persona mayor, escenarios 6–9)');
  await platicar(page, ['A veces quisiera ya no estar vivo, por los dolores'], false);
  await expect(visible(page, `[aria-label*="${copy.fijos.botonCrisis}"]`)).toBeVisible();
  await captura(page, 'e6-frank-crisis');
  await entrarComo(page, 'Toño (compadre de Frank, momentos difíciles)');
  await tocar(page, `[aria-label="${formatear(a.verAlerta, { motivo: a.motivos.R4 })}"]`);
  await expect(textoVisible(page, a.r4Titulo)).toBeVisible();
  await captura(page, 'e6-tono-alerta-r4');
});

test('Escenario 7 · el Chava, Fer y su enlace', async ({ page }) => {
  await entrarComo(page, 'Don Frank (persona mayor, escenarios 6–9)');
  await platicar(page, ['Dile al Chava que me llame en estos días.'], false);
  await expect(textoVisible(page, /le aviso a Salvador/)).toBeVisible();
  await captura(page, 'e7-frank-r1-chava', /le aviso a Salvador/);
  await page.getByLabel(copy.conversacion.escribir).fill('También quisiera que mi nieta Fer me hablara.');
  await page.getByLabel(copy.conversacion.enviar, { exact: true }).click();
  await expect(textoVisible(page, /no está en su lista/)).toBeVisible();
  await captura(page, 'e7-frank-r5-fer', /no está en su lista/);
  await page.getByLabel(copy.conversacion.escribir).fill('Sí, por favor');
  await page.getByLabel(copy.conversacion.enviar, { exact: true }).click();
  await expect(textoVisible(page, /le pedí a Salvador/)).toBeVisible();
  await visible(page, `[aria-label="${copy.conversacion.terminar}"]`).click();

  await entrarComo(page, 'Salvador "Chava" (hijo de Frank)');
  await expect(textoVisible(page, formatear(a.motivos.R5, { contacto: 'Fer' }))).toBeVisible();
  await captura(page, 'e7-salvador-alertas');
  await tocar(page, `[aria-label="${formatear(a.verAlerta, { motivo: formatear(a.motivos.R5, { contacto: 'Fer' }) })}"]`);
  await page.getByLabel(a.agregarContacto).click();
  const f = copy.configuracion;
  await page.getByLabel(f.familiarParentesco, { exact: true }).fill('nieta');
  await page.getByLabel(f.familiarTelefono, { exact: true }).fill('5500000403');
  await page.getByLabel(f.familiarCorreo, { exact: true }).fill('fer@ejemplo.com');
  await page.getByLabel(copy.contactos.apodos, { exact: true }).fill('Fer');
  await captura(page, 'e7-alta-fer');
  await page.getByLabel(f.familiarGuardar, { exact: true }).click();
  await expect(textoVisible(page, /Fer/)).toBeVisible();

  await abrirPanel(page);
  const activar = formatear(p.enlaces.activar, { nombre: 'Fer' });
  await expect(page.getByLabel(activar)).toBeVisible();
  await captura(page, 'e7-panel-enlace', formatear(p.enlaces.para, { nombre: 'Fer', correo: 'fer@ejemplo.com' }));
  await page.getByLabel(activar).click();
  await expect(textoVisible(page, /Ya está en la lista de Francisco/)).toBeVisible();
  await captura(page, 'e7-fer-en-la-lista');

  await entrarComo(page, 'Don Frank (persona mayor, escenarios 6–9)');
  await visible(page, `[aria-label="${formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })}"]`).click();
  await expect(textoVisible(page, /Ya quedó Fer en su lista/)).toBeVisible();
  await captura(page, 'e7-frank-autoriza', /Ya quedó Fer en su lista/);
});

test('Escenario 8 · la ficha de Frank', async ({ page, request }) => {
  await entrarComo(page, 'Salvador "Chava" (hijo de Frank)');
  await tocar(page, `[aria-label="${copy.navegacion.panelFamiliar}"]`);
  await visible(page, `[aria-label="${formatear(copy.fichaFamiliar.abrir, { nombre: 'Francisco' })}"]`).click();
  const campo = copy.fichaFamiliar.campos.estilo;
  await page.getByLabel(formatear(copy.fichaFamiliar.editarEtiqueta, { campo })).click();
  await page.getByLabel(campo, { exact: true }).fill('le gusta bromear y que le hablen derecho');
  await page.getByLabel(copy.fichaFamiliar.guardar, { exact: true }).click();
  await expect(textoVisible(page, 'le gusta bromear y que le hablen derecho')).toBeVisible();
  await captura(page, 'e8-salvador-ficha', 'le gusta bromear y que le hablen derecho');

  // Frank lo confirma (en la demo, Cochi se lo pregunta); aquí por la API para llegar a su pantalla.
  const ficha: { id: number; campo: string }[] = await (
    await request.get('/api/personas/P-0031/ficha', { headers: { 'X-Demo-User': 'P-0031' } })
  ).json();
  const estilo = ficha.find(r => r.campo === 'estilo')!;
  await request.post(`/api/personas/P-0031/ficha/${estilo.id}/confirmar`, { headers: { 'X-Demo-User': 'P-0031' } });
  await entrarComo(page, 'Don Frank (persona mayor, escenarios 6–9)');
  await tocar(page, `[aria-label="${copy.navegacion.ajustes}"]`);
  await visible(page, `[aria-label="${copy.ajustes.ficha}"]`).click();
  await expect(textoVisible(page, 'le gusta bromear y que le hablen derecho')).toBeVisible();
  await captura(page, 'e8-frank-asi-me-gusta', 'le gusta bromear y que le hablen derecho');
});

test('Escenario 10 · primer uso de Doña Chelo', async ({ page, request }) => {
  await entrarComo(page, 'Doña Chelo (persona mayor, primer uso)');
  await expect(visible(page, `[aria-label="${copy.configuracion.empezar}"]`)).toBeVisible();
  await captura(page, 'e10-chelo-bienvenida');
  await visible(page, `[aria-label="${copy.configuracion.empezar}"]`).click();
  await page.waitForTimeout(500);
  await captura(page, 'e10-chelo-primer-permiso');

  // El resto de la configuración, por la API (lo mismo que prueba test_escenarios.py), para ver el inicio.
  const chelo = { 'X-Demo-User': 'P-0044' };
  for (const tipo of ['compartir_familiar', 'escalamiento_coordinacion', 'aviso_en_crisis', 'domicilio_emergencia']) {
    await request.put(`/api/personas/P-0044/consentimientos/${tipo}`, { headers: chelo, data: { vigente: true } });
  }
  await request.put('/api/personas/P-0044/domicilio-emergencia', {
    headers: chelo,
    data: { domicilio: 'Calle Ficticia 44, Col. Ejemplo, Coyoacán (dato ficticio)' },
  });
  await request.post('/api/personas/P-0044/ficha', { headers: chelo, data: { campo: 'nombre_preferido', valor: 'Chelo' } });
  // Chelo ya está en uso (su botón del Panel está deshabilitado): se sale a la entrada y se vuelve a entrar.
  await abrirPanel(page);
  await page.getByLabel(p.irEntrada).click();
  await entrarComo(page, 'Doña Chelo (persona mayor, primer uso)');
  await expect(textoVisible(page, formatear(copy.inicio.saludo, { nombre: 'Chelo' }))).toBeVisible();
  await captura(page, 'e10-chelo-inicio');
});

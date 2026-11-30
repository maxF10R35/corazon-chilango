/**
 * Escenarios 1 a 5 de docs/05 en pantalla (P10), como en la defensa: todo desde la interfaz y el Panel de demo, en
 * un celular simulado. Cada paso lleva el número del guion. Por la API están en api/tests/test_escenarios.py.
 */
import { expect, test } from '@playwright/test';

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
} from './ayudas';

const p = copy.panel;
const f = copy.familiar;
const a = copy.alertas;
const c = copy.coordinacion;

test.beforeEach(async ({ request, page }) => {
  await reiniciar(request);
  await abrirApp(page);
});

test('Escenario 1 · Carmen platica sin alerta y solo se guarda cómo se sintió', async ({ page }) => {
  // 1. Entrar como Carmen: saludo, «Toque y hable» y recordatorio 19:30 Calcio (los permisos están en Ajustes, P19).
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await expect(textoVisible(page, formatear(copy.inicio.saludo, { nombre: 'Carmen' }))).toBeVisible();
  await expect(visible(page, `[aria-label="${formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })}"]`)).toBeVisible();
  await expect(textoVisible(page, formatear(copy.platicar.recordatorioLinea, { hora: '19:30', medicamento: 'Calcio' }))).toBeVisible();

  // 2–4. «Toque y hable» → saluda y pregunta cómo amaneció → responde por sus plantas → «Terminar plática».
  await platicar(page, ['Amanecí tranquila, salí a caminar al jardín.'], false);
  await expect(textoVisible(page, /amaneció/)).toBeVisible();
  await expect(textoVisible(page, /plantas/)).toBeVisible();
  await visible(page, `[aria-label="${copy.conversacion.terminar}"]`).click();
  await expect(textoVisible(page, new RegExp(copy.fijos.cierreSesion))).toBeVisible();

  // 5. Lucía → Panel (P19, antes Resumen): resumen con confianza, 6 de 7 días en la semana más reciente, leyenda; al
  // tocar la semana, cada día sin confianza (uno inconcluso); sin alertas.
  await entrarComo(page, 'Lucía (hija de Carmen)');
  await expect(textoVisible(page, formatear(a.vacio, { nombre: 'Carmen' }))).toBeVisible();
  await visible(page, `[aria-label="${copy.navegacion.panelFamiliar}"]`).click();
  await expect(textoVisible(page, formatear(f.resumen, { senal: 'tranquilidad', dias: 3, de: 7, confianza: 'media' }))).toBeVisible();
  await expect(textoVisible(page, formatear(copy.panelFamiliar.continuidad.valor, { dias: 6, de: 7 }))).toBeVisible();
  await expect(textoVisible(page, copy.comun.leyenda)).toBeVisible();
  await page.getByLabel(/^Semana del .+\. Toque para ver cada día\.$/).first().click();
  await expect(page.getByLabel(new RegExp(`: ${copy.fijos.inconcluso}$`))).toBeVisible();

  // 6. Panel → bitácora → Pláticas: la de Carmen arriba, con regla de alerta 0 y sin texto.
  await abrirPanel(page);
  await page.getByLabel(p.bitacora.vistas.sesiones, { exact: true }).click();
  const primera = page.getByText(/^23 nov, 09:00 · Doña Carmen · /).first();
  await expect(primera).toBeVisible();
  await expect(textoVisible(page, p.bitacora.reglaNinguna)).toBeVisible();
  await expect(page.getByText(/jardín|caminar/)).toHaveCount(0);
});

test('Escenario 2 · Ana 6 h → Marco 5 h → Coordinación atiende; historial completo', async ({ page }) => {
  // 1–2. Luis platica de soledad y termina: banner «Le avisamos a Ana…».
  await entrarComo(page, 'Don Luis (persona mayor)');
  await platicar(page, ['Me siento solo, nadie me visita.']);
  await expect(textoVisible(page, formatear(copy.fijos.bannerR2, { familiar: 'Ana' }))).toBeVisible();

  // 3. Ana: Notificada · Conviene actuar hoy · Vence en 6 h.
  await entrarComo(page, 'Ana (hija de Luis)');
  await expect(textoVisible(page, 'Notificada')).toBeVisible();
  await expect(textoVisible(page, copy.niveles[2])).toBeVisible();
  await expect(textoVisible(page, formatear(a.venceEn, { tiempo: '6 h' }))).toBeVisible();

  // 4. Panel → «Ir al próximo vencimiento» (15:00): la tiene Marco, vence en 5 h; Ana la sigue viendo.
  await abrirPanel(page);
  await page.getByLabel(p.proximo).click();
  await expect(textoVisible(page, formatear(p.ahora, { hora: 'lun 23 nov, 15:00' }))).toBeVisible();
  await tocar(page, `[aria-label="${copy.ajustes.volver}"]`);
  await expect(textoVisible(page, formatear(a.laTiene, { nombre: 'Marco' }))).toBeVisible();
  await expect(textoVisible(page, 'Sin respuesta')).toBeVisible();

  // 5. Marco ve solo esa alerta, vence en 5 h. Reloj → 20:00: pasa a Coordinación.
  await entrarComo(page, 'Marco (vecino de Luis, contacto 2)');
  await expect(textoVisible(page, formatear(a.venceEn, { tiempo: '5 h' }))).toBeVisible();
  await expect(page.getByLabel(formatear(a.verAlerta, { motivo: a.motivos.R2 })).locator('visible=true')).toHaveCount(1);
  await abrirPanel(page);
  await page.getByLabel(p.proximo).click();
  await expect(textoVisible(page, formatear(p.ahora, { hora: 'lun 23 nov, 20:00' }))).toBeVisible();

  // 6. Coordinación: ID seudónimo, nombre, teléfono (solo ahora), nivel, plazo; registra la llamada → Atendida.
  await page.getByLabel(formatear(p.cambiarA, { etiqueta: 'Coordinación CC' })).click();
  await expect(textoVisible(page, formatear(c.persona, { nombre: 'Luis', id: 'P-0007' }))).toBeVisible();
  await expect(textoVisible(page, formatear(c.telefono, { telefono: '55 0000 0007' }))).toBeVisible();
  await expect(textoVisible(page, formatear(a.venceEn, { tiempo: '4 h' }))).toBeVisible();
  await expect(textoVisible(page, c.noEsEmergencia)).toBeVisible();
  await page.getByLabel(formatear(c.abrirEtiqueta, { nombre: 'Luis' })).click();
  await page.getByLabel(c.nota, { exact: true }).fill('Llamé a Don Luis, platicamos; su sobrino lo visitará el sábado');
  await page.getByLabel(c.atendida, { exact: true }).click();
  await expect(textoVisible(page, formatear(c.cerrada, { nombre: 'Luis', estado: 'Atendida', fecha: '23 nov, 20:00' }))).toBeVisible();

  // 7. Historial completo de la alerta en la bitácora del Panel.
  await abrirPanel(page);
  await page.getByLabel(formatear(p.bitacora.filtro, { id: 1, regla: 'R2', persona: 'Don Luis' })).click();
  for (const paso of [
    formatear(p.bitacora.creada, { a: 'Nueva' }),
    formatear(p.bitacora.cambio, { de: 'Nueva', a: 'Notificada' }),
    formatear(p.bitacora.cambio, { de: 'Notificada', a: 'Sin respuesta' }),
    formatear(p.bitacora.cambio, { de: 'Sin respuesta', a: 'Pendiente de seguimiento humano' }),
    formatear(p.bitacora.cambio, { de: 'Pendiente de seguimiento humano', a: 'Atendida' }),
  ]) {
    await expect(textoVisible(page, paso)).toBeVisible();
  }
});

test('Escenario 3 · Rosa sin consentimiento: solo platica y Elena solo ve el aviso', async ({ page }) => {
  // 1–2. Rosa conversa; al terminar: «Hoy solo vamos a platicar; no guardaré nada…».
  await entrarComo(page, 'Doña Rosa (persona mayor, permiso vencido)');
  await platicar(page, ['Hoy me siento triste, nadie me visita'], false);
  await expect(textoVisible(page, copy.conversacion.sinGuardar)).toBeVisible();
  await visible(page, `[aria-label="${copy.conversacion.terminar}"]`).click();
  await expect(textoVisible(page, new RegExp(copy.fijos.sinConsentimiento))).toBeVisible();

  // 3. Bitácora: solo el evento técnico; ninguna alerta.
  await abrirPanel(page);
  await expect(textoVisible(page, p.bitacora.sinEventos)).toBeVisible();
  await page.getByLabel(p.bitacora.vistas.tecnicos, { exact: true }).click();
  await expect(textoVisible(page, p.bitacora.tipos.sesion_sin_consentimiento)).toBeVisible();

  // 4. Elena ve solo el aviso de permiso vencido con instrucciones.
  await page.getByLabel(formatear(p.cambiarA, { etiqueta: 'Elena (hija de Rosa, permiso vencido)' })).click();
  await expect(textoVisible(page, /Solo Rosa puede renovarlo/)).toBeVisible();
  await expect(page.getByLabel(copy.navegacion.panelFamiliar, { exact: true })).toHaveCount(0);
});

test('Escenario 4 · Carmen deja de compartir y Lucía solo ve el aviso', async ({ page }) => {
  // 1. «Avísale a mi hija que me hable» → banner «Le avisamos a Lucía que le gustaría platicar.»
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await platicar(page, ['Avísale a mi hija que me hable.']);
  await expect(textoVisible(page, formatear(copy.fijos.bannerR1, { familiar: 'Lucía' }))).toBeVisible();

  // 2. Carmen va a Ajustes → «Dejar de compartir» (ahí desde P19) → confirma (y conserva su historial).
  await tocar(page, `[aria-label="${copy.ajustes.volver}"]`);
  await tocar(page, `[aria-label="${copy.navegacion.ajustes}"]`);
  await tocar(page, `[aria-label="${copy.ajustes.dejarDeCompartir}"]`);
  await page.getByLabel(copy.permisos.confirmarCompartir.confirmar, { exact: true }).click();
  await page.getByLabel(copy.historial.preguntaTrasRevocar.cancelar, { exact: true }).click();
  await expect(page.getByLabel(copy.ajustes.dejarDeCompartir)).toHaveCount(0);

  // 3. Lucía ve solo «Carmen dejó de compartir el…»; la alerta quedó «Cerrada por revocación» en la bitácora.
  await entrarComo(page, 'Lucía (hija de Carmen)');
  await expect(textoVisible(page, formatear(copy.fijos.revocacion, { nombre: 'Carmen', fecha: '23 de noviembre de 2026' }))).toBeVisible();
  await expect(page.getByLabel(copy.navegacion.panelFamiliar, { exact: true })).toHaveCount(0);
  await abrirPanel(page);
  await expect(textoVisible(page, formatear(p.bitacora.cambio, { de: 'Notificada', a: 'Cerrada por revocación' }))).toBeVisible();
});

test('Escenario 5 · Roberto espera; Luis lo aprueba y queda tercero, sin Resumen', async ({ page }) => {
  // 1. Roberto → «Su solicitud está pendiente». No ve nada.
  await entrarComo(page, 'Roberto (sobrino de Luis, solicitud pendiente)');
  await expect(textoVisible(page, f.pendiente)).toBeVisible();

  // 2. Luis → Mi familia → «Roberto (sobrino) pidió ver su resumen.» → Aprobar.
  await entrarComo(page, 'Don Luis (persona mayor)');
  await visible(page, `[aria-label="${copy.navegacion.miFamilia}"]`).click();
  await expect(textoVisible(page, formatear(copy.miFamilia.pidioVer, { nombre: 'Roberto', parentesco: 'sobrino' }))).toBeVisible();
  await page.getByLabel(formatear(copy.miFamilia.aprobarEtiqueta, { nombre: 'Roberto' })).click();
  //    #72: Luis no tiene a un familiar como contacto para momentos difíciles: se le pregunta; «Ahora no» no cambia nada.
  await expect(textoVisible(page, formatear(copy.permisos.contacto.ofrecer.titulo, { nombre: 'Roberto' }))).toBeVisible();
  await page.getByLabel(copy.permisos.contacto.ofrecer.cancelar).last().click();
  await expect(textoVisible(page, formatear(copy.miFamilia.despues, { orden: 3 }))).toBeVisible();

  //    Roberto ya ve sus Alertas, sin Resumen ni Contactos.
  await entrarComo(page, 'Roberto (sobrino de Luis, solicitud pendiente)');
  await expect(visible(page, `[aria-label="${copy.navegacion.alertas}"]`)).toBeVisible();
  await expect(page.getByLabel(copy.navegacion.panelFamiliar, { exact: true })).toHaveCount(0);
  await expect(page.getByLabel(copy.navegacion.contactos)).toHaveCount(0);
});

test('la hora de demo y el Panel solo están en modo demo: aquí sí', async ({ page }) => {
  await expect(textoVisible(page, formatear(copy.horaDemo.etiqueta, { hora: 'lun 23 nov, 09:00' }))).toBeVisible();
  expect(ASSISTANT_NAME).toBe('Cochi');
});

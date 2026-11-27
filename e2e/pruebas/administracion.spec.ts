/**
 * Administración en pantalla (P18, docs/03 casos 12–14, docs/04 §3), contra la API aislada de las pruebas. Esa API
 * no tiene clave de Anthropic: aunque se prenda el interruptor, Cochi contesta con el guion y la persona no ve el
 * aviso de IA, porque no habría IA. El aviso con IA real lo cubren las pruebas de la API y de la app con un Claude
 * falso; aquí solo se ve cómo se muestra, contestando el inicio de la plática como lo haría la API con IA.
 * La contraseña «clave-e2e» es solo de esta API (compose.yaml, servicio api-e2e).
 */
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

import { ASSISTANT_NAME, abrirApp, copy, entrarComo, formatear, reiniciar, textoVisible, tocar, visible } from './ayudas';

const CLAVE = 'clave-e2e';
const t = copy.administracion;
const NOMBRE_COCHI = formatear(t.interruptores.cochi_ia, { asistente: ASSISTANT_NAME });
const AVISO = formatear(copy.conversacion.avisoIA, { asistente: ASSISTANT_NAME });

async function irAEntrar(page: Page) {
  await tocar(page, `[aria-label="${copy.entrada.administracion}"]`);
  await expect(textoVisible(page, t.entrar.titulo)).toBeVisible();
}

async function escribirYEntrar(page: Page, clave: string) {
  const campo = visible(page, `[aria-label="${t.entrar.etiqueta}"]`);
  await campo.fill(clave);
  await tocar(page, `[aria-label="${t.entrar.boton}"]`);
}

async function sesionPorApi(request: APIRequestContext): Promise<Record<string, string>> {
  const r = await request.post('/api/admin/entrar', { data: { clave: CLAVE } });
  expect(r.status()).toBe(200);
  return { 'X-Admin-Token': (await r.json()).sesion };
}

async function apagarTodo(request: APIRequestContext) {
  const admin = await sesionPorApi(request);
  for (const clave of ['cochi_ia', 'clasificador_ia']) {
    await request.put(`/api/admin/interruptores/${clave}`, { data: { valor: false }, headers: admin });
  }
  await request.post('/api/admin/salir', { headers: admin });
}

test.beforeEach(async ({ request, page }) => {
  await reiniciar(request);
  await apagarTodo(request); // los interruptores no se borran al reiniciar la demo: cada prueba empieza apagada
  await abrirApp(page);
});

test('entrar: una contraseña equivocada dice cuántos intentos quedan; la correcta abre la pantalla', async ({ page }) => {
  await irAEntrar(page);
  await escribirYEntrar(page, 'equivocada');
  await expect(textoVisible(page, formatear(t.entrar.incorrecta, { n: 2 }))).toBeVisible();
  await escribirYEntrar(page, CLAVE);
  await expect(textoVisible(page, t.nota)).toBeVisible();
  await expect(textoVisible(page, formatear(t.usuarios.fila, { nombre: t.usuarios.personas_mayores, n: 5 }))).toBeVisible();
  await expect(textoVisible(page, formatear(t.servicios.sinClave, { asistente: ASSISTANT_NAME }))).toBeVisible();
  await expect(textoVisible(page, t.parametros.titulo)).toBeVisible();
});

test('prender la IA pide confirmación, queda en el historial y se puede probar Claude', async ({ page, request }) => {
  await irAEntrar(page);
  await escribirYEntrar(page, CLAVE);
  await tocar(page, `[role="switch"][aria-label="${NOMBRE_COCHI}"]`);
  await expect(textoVisible(page, formatear(t.interruptores.prender.titulo, { nombre: NOMBRE_COCHI }))).toBeVisible();
  await tocar(page, `[aria-label="${t.interruptores.prender.confirmar}"]`);
  // El interruptor dice su estado con texto e ícono (no solo color).
  await expect(visible(page, `[role="switch"][aria-label="${NOMBRE_COCHI}"]`)).toContainText(copy.permisos.activo);
  await expect(page.getByText(new RegExp(`${NOMBRE_COCHI}: ${t.interruptores.prendido}$`)).locator('visible=true').first()).toBeVisible();

  // Lo mismo en la API: vale para todos.
  const admin = await sesionPorApi(request);
  const resumen = await (await request.get('/api/admin', { headers: admin })).json();
  expect(resumen.interruptores.vigentes.cochi_ia).toBe(true);

  await tocar(page, `[aria-label="${t.servicios.probar}"]`);
  await expect(textoVisible(page, formatear(t.servicios.pruebaFallo, { motivo: t.motivos.sin_clave }))).toBeVisible();

  await tocar(page, `[aria-label="${t.salir}"]`);
  await expect(textoVisible(page, copy.entrada.tituloPerfil)).toBeVisible();
});

test('nadie más entra a Administración, y Administración no ve nada de una persona', async ({ request }) => {
  expect((await request.get('/api/admin')).status()).toBe(401);
  for (const quien of ['P-0012', 'F-ANA', 'C-COY01', 'DEMO']) {
    expect((await request.get('/api/admin', { headers: { 'X-Demo-User': quien } })).status()).toBe(403);
  }
  const admin = await sesionPorApi(request);
  for (const ruta of ['/api/mis/tendencia/P-0012', '/api/personas/P-0012/ficha', '/api/alertas']) {
    expect((await request.get(ruta, { headers: admin })).status()).toBe(403);
  }
});

test('sin clave de Anthropic, aunque el interruptor esté prendido, la persona no ve el aviso: contesta el guion', async ({ page, request }) => {
  const admin = await sesionPorApi(request);
  await request.put('/api/admin/interruptores/cochi_ia', { data: { valor: true }, headers: admin });
  const inicio = await (await request.post('/api/sesiones/iniciar', { headers: { 'X-Demo-User': 'P-0012' } })).json();
  expect(inicio.ia_cochi).toBe(false);
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await tocar(page, `[aria-label="${formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })}"]`);
  await expect(page.getByLabel(copy.conversacion.escribir)).toBeVisible();
  await expect(page.getByText(AVISO)).toHaveCount(0);
});

test('con IA en la plática, el aviso se ve arriba y al tocarlo explica qué pasa con lo que platica', async ({ page }) => {
  await page.route('**/api/sesiones/iniciar', async ruta => {
    const respuesta = await ruta.fetch();
    await ruta.fulfill({ response: respuesta, json: { ...(await respuesta.json()), ia_cochi: true, ia_clasificador: true } });
  });
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  await tocar(page, `[aria-label="${formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })}"]`);
  await expect(textoVisible(page, AVISO)).toBeVisible();
  await tocar(page, `[aria-label="${formatear(copy.conversacion.avisoIAEtiqueta, { asistente: ASSISTANT_NAME })}"]`);
  await expect(textoVisible(page, copy.permisos.voz.titulo)).toBeVisible();
});

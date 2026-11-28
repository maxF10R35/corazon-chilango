import { expect, type APIRequestContext, type Page } from '@playwright/test';

import { ASSISTANT_NAME, copy, formatear } from '../../app/src/copy/es-MX';

export { ASSISTANT_NAME, copy, formatear };

export const DEMO = { 'X-Demo-User': 'DEMO' };

/** Como en la demo: «Antes de empezar: Panel de demo → Reiniciar datos». Por la API, para que cada prueba empiece igual. */
export async function reiniciar(request: APIRequestContext): Promise<void> {
  const respuesta = await request.post('/api/demo/reset', { headers: DEMO });
  expect(respuesta.ok()).toBeTruthy();
}

/** Lo que el Panel hace con el reloj, por la API (para preparar una pantalla sin recorrer todo el guion). */
export async function adelantar(request: APIRequestContext, horas: number): Promise<void> {
  expect((await request.post('/api/demo/reloj', { headers: DEMO, data: { horas } })).ok()).toBeTruthy();
}

/** Una plática por la API (para preparar datos de otra pantalla). */
export async function platicarPorApi(request: APIRequestContext, usuario: string, ...frases: string[]): Promise<void> {
  const headers = { 'X-Demo-User': usuario };
  const { sesion_id } = await (await request.post('/api/sesiones/iniciar', { headers })).json();
  for (const texto of frases) await request.post(`/api/sesiones/${sesion_id}/turno`, { headers, data: { texto } });
  await request.post(`/api/sesiones/${sesion_id}/terminar`, { headers });
}

/** El primer elemento visible (las pantallas de atrás siguen montadas, ocultas). */
export function visible(page: Page, selector: string) {
  return page.locator(selector).locator('visible=true').first();
}

export function textoVisible(page: Page, texto: string | RegExp) {
  return page.getByText(texto, { exact: typeof texto === 'string' }).locator('visible=true').first();
}

/**
 * Toca un elemento en su lugar de la pantalla, como un dedo. Los encabezados de las pestañas que no se ven siguen
 * montados en el mismo lugar y son idénticos (misma franja de hora, mismo «Volver»): responde el que esté encima.
 */
export async function tocar(page: Page, selector: string): Promise<void> {
  const elemento = visible(page, selector);
  await expect(elemento).toBeVisible();
  await elemento.scrollIntoViewIfNeeded(); // como un dedo: primero se desplaza hasta verlo
  const caja = await elemento.boundingBox();
  if (!caja) throw new Error(`Sin caja en pantalla: ${selector}`);
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2);
}

/** Abre el Panel desde la franja «Hora de demo» del encabezado. */
export async function abrirPanel(page: Page): Promise<void> {
  await tocar(page, '[aria-label*="Abrir el Panel de demo"]');
  await expect(textoVisible(page, copy.panel.reloj)).toBeVisible();
}

/** Desde la entrada o cualquier pantalla: Panel → «Entrar como…». */
export async function entrarComo(page: Page, etiqueta: string): Promise<void> {
  await abrirPanel(page);
  await page.getByLabel(formatear(copy.panel.cambiarA, { etiqueta })).click();
  await expect(page.getByText(copy.panel.reloj)).toHaveCount(0); // el Panel se cerró
}

export async function abrirApp(page: Page): Promise<void> {
  await page.goto('/');
  await expect(textoVisible(page, copy.entrada.tituloPerfil)).toBeVisible();
}

/** «Toque y hable» → escribe cada frase → (opcional) «Terminar plática». */
export async function platicar(page: Page, frases: string[], terminar = true): Promise<void> {
  await visible(page, `[aria-label="${formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })}"]`).click();
  for (const frase of frases) {
    await page.getByLabel(copy.conversacion.escribir).fill(frase);
    await page.getByLabel(copy.conversacion.enviar, { exact: true }).click();
    await expect(
      page.getByLabel(formatear(copy.conversacion.burbujaPersona, { texto: frase })).locator('visible=true').first(),
    ).toBeVisible();
  }
  if (terminar) await visible(page, `[aria-label="${copy.conversacion.terminar}"]`).click();
}

export type Hallazgo = { pantalla: string; tipo: string; detalle: string };
const OBJETIVO_MINIMO = 56;

/** Accesibilidad medida en pantalla (P10, docs/04 §6): nombre, objetivos de 56 dp y tamaño de letra. */
export async function medir(page: Page, pantalla: string, letraMinima: number): Promise<Hallazgo[]> {
  await page.waitForTimeout(400);
  return page.evaluate(
    ({ pantalla, letraMinima, objetivo }) => {
      const hallazgos: { pantalla: string; tipo: string; detalle: string }[] = [];
      const seVe = (el: Element) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !el.closest('[aria-hidden="true"]');
      };
      const tocables = document.querySelectorAll(
        '[role="button"],[role="switch"],[role="radio"],[role="tab"],[role="link"],[role="checkbox"],button,a[href],input,textarea',
      );
      for (const el of tocables) {
        if (!seVe(el)) continue;
        const nombre = (el.getAttribute('aria-label') ?? (el as HTMLElement).innerText ?? el.getAttribute('placeholder') ?? '').trim();
        const r = el.getBoundingClientRect();
        if (!nombre) hallazgos.push({ pantalla, tipo: 'sin nombre', detalle: el.outerHTML.slice(0, 100) });
        if (r.height < objetivo - 0.5 || r.width < objetivo - 0.5) {
          hallazgos.push({ pantalla, tipo: 'objetivo chico', detalle: `${nombre.slice(0, 50)} (${Math.round(r.width)}×${Math.round(r.height)})` });
        }
      }
      const vistos = new Set<string>();
      const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let nodo = recorrido.nextNode(); nodo; nodo = recorrido.nextNode()) {
        const texto = nodo.textContent?.trim();
        const el = nodo.parentElement;
        if (!texto || !el || !seVe(el) || /^[-\u{F0000}-\u{FFFFD}]+$/u.test(texto)) continue; // íconos
        const tamano = parseFloat(getComputedStyle(el).fontSize);
        const clave = `${tamano}:${texto.slice(0, 40)}`;
        if (tamano < letraMinima && !vistos.has(clave)) {
          vistos.add(clave);
          hallazgos.push({ pantalla, tipo: 'letra chica', detalle: `${tamano}px · ${texto.slice(0, 60)}` });
        }
      }
      return hallazgos;
    },
    { pantalla, letraMinima, objetivo: OBJETIVO_MINIMO },
  );
}

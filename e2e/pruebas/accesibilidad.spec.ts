/**
 * Accesibilidad medida en pantalla (P10, docs/04 §6), en un celular simulado:
 * - todo lo que se toca tiene un nombre que lee el lector de pantalla;
 * - objetivos táctiles de al menos 56 dp de alto y de ancho (en la web de React Native, 1 dp = 1 px);
 * - letra de al menos 18 pt en las pantallas de la persona mayor y 16 pt en las demás (el texto base es 18).
 * El contraste de los colores se prueba en app/__tests__/tema.test.ts.
 */
import { expect, test, type Page } from '@playwright/test';

import {
  ASSISTANT_NAME,
  abrirApp,
  abrirPanel,
  adelantar,
  copy,
  entrarComo,
  formatear,
  platicarPorApi,
  reiniciar,
  tocar,
  visible,
} from './ayudas';

type Hallazgo = { pantalla: string; tipo: string; detalle: string };
const OBJETIVO_MINIMO = 56;

async function medir(page: Page, pantalla: string, letraMinima: number): Promise<Hallazgo[]> {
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

async function irA(page: Page, etiqueta: string) {
  await tocar(page, `[aria-label="${etiqueta}"]`);
}

const PERSONA_MAYOR = 18;
const GENERAL = 16;

test.beforeEach(async ({ request, page }) => {
  await reiniciar(request);
  await abrirApp(page);
});

test('persona mayor: entrada, Platicar, plática, Mi familia, Ajustes y Permisos', async ({ page }) => {
  const hallazgos = [...(await medir(page, 'Entrada', PERSONA_MAYOR))];
  await entrarComo(page, 'Doña Carmen (persona mayor)');
  hallazgos.push(...(await medir(page, 'Platicar', PERSONA_MAYOR)));
  await irA(page, formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME }));
  await expect(page.getByLabel(copy.conversacion.escribir)).toBeVisible();
  hallazgos.push(...(await medir(page, 'Plática con Cochi', PERSONA_MAYOR)));
  await irA(page, copy.ajustes.volver);
  await irA(page, copy.navegacion.miFamilia);
  hallazgos.push(...(await medir(page, 'Mi familia', PERSONA_MAYOR)));
  await irA(page, copy.navegacion.ajustes);
  hallazgos.push(...(await medir(page, 'Ajustes', PERSONA_MAYOR)));
  await irA(page, copy.ajustes.medicamentos); // P19
  await expect(visible(page, `text=${copy.medicamentos.intro}`)).toBeVisible();
  hallazgos.push(...(await medir(page, 'Mis medicamentos', PERSONA_MAYOR)));
  await irA(page, copy.medicamentos.agregar);
  hallazgos.push(...(await medir(page, 'Agregar un medicamento', PERSONA_MAYOR)));
  await irA(page, copy.ajustes.volver);
  await irA(page, copy.ajustes.permisos);
  hallazgos.push(...(await medir(page, 'Permisos', PERSONA_MAYOR)));
  await irA(page, copy.ajustes.volver);
  await irA(page, copy.ajustes.ficha); // P20 (#44)
  await irA(page, copy.ficha.agregar);
  await tocar(page, `[role="radio"][aria-label="${copy.ficha.campos.temas_que_alegran}"]`);
  hallazgos.push(...(await medir(page, 'Así me gusta platicar · Agregar algo', PERSONA_MAYOR)));
  await tocar(page, `[role="radio"][aria-label="${copy.ficha.campos.trato}"]`);
  hallazgos.push(...(await medir(page, 'Agregar algo · Cómo le hablo', PERSONA_MAYOR)));
  test.info().attach('hallazgos', { body: JSON.stringify(hallazgos, null, 2), contentType: 'application/json' });
  expect(hallazgos).toEqual([]);
});

test('familiar: Alertas, detalle, Panel, Eventos, Contactos y Cuenta', async ({ page, request }) => {
  await platicarPorApi(request, 'P-0007', 'Me siento solo, nadie me visita.');
  await entrarComo(page, 'Ana (hija de Luis)');
  const hallazgos = [...(await medir(page, 'Alertas', GENERAL))];
  await irA(page, formatear(copy.alertas.verAlerta, { motivo: copy.alertas.motivos.R2 }));
  await expect(visible(page, `text=${copy.alertas.historial}`)).toBeVisible();
  hallazgos.push(...(await medir(page, 'Detalle de alerta', GENERAL)));
  await irA(page, copy.ajustes.volver);
  await irA(page, copy.navegacion.panelFamiliar);
  hallazgos.push(...(await medir(page, 'Panel', GENERAL)));
  await irA(page, formatear(copy.panelFamiliar.verTextoDe, { titulo: copy.panelFamiliar.senales.titulo }));
  hallazgos.push(...(await medir(page, 'Panel con el texto abierto', GENERAL)));
  await irA(page, formatear(copy.panelFamiliar.eventos, { nombre: 'Luis' }));
  hallazgos.push(...(await medir(page, 'Eventos', GENERAL)));
  await irA(page, copy.ajustes.volver);
  await irA(page, copy.navegacion.contactos);
  hallazgos.push(...(await medir(page, 'Contactos', GENERAL)));
  await irA(page, copy.navegacion.cuenta);
  hallazgos.push(...(await medir(page, 'Cuenta', GENERAL)));
  test.info().attach('hallazgos', { body: JSON.stringify(hallazgos, null, 2), contentType: 'application/json' });
  expect(hallazgos).toEqual([]);
});

test('familiar: Proponer un medicamento (P19), Proponer algo en la ficha y Agregar contacto (P20)', async ({ page }) => {
  await entrarComo(page, 'Lucía (hija de Carmen)');
  await irA(page, copy.navegacion.panelFamiliar);
  await irA(page, copy.panelFamiliar.medicamentos.proponer);
  const hallazgos = await medir(page, 'Proponer un medicamento', GENERAL);
  await irA(page, copy.ajustes.volver);
  await irA(page, formatear(copy.fichaFamiliar.abrir, { nombre: 'Carmen' }));
  await irA(page, copy.fichaFamiliar.proponer);
  await tocar(page, `[role="radio"][aria-label="${copy.fichaFamiliar.campos.estilo}"]`);
  hallazgos.push(...(await medir(page, 'Ficha · Proponer algo', GENERAL)));
  await irA(page, copy.ajustes.volver);
  await irA(page, copy.navegacion.contactos);
  await irA(page, copy.contactos.agregar);
  hallazgos.push(...(await medir(page, 'Agregar contacto', GENERAL)));
  test.info().attach('hallazgos', { body: JSON.stringify(hallazgos, null, 2), contentType: 'application/json' });
  expect(hallazgos).toEqual([]);
});

test('Coordinación y Panel de demo', async ({ page, request }) => {
  await platicarPorApi(request, 'P-0007', 'Me siento solo, nadie me visita.');
  await adelantar(request, 11);
  await entrarComo(page, 'Coordinación piloto Coyoacán');
  const hallazgos = [...(await medir(page, 'Pendientes', GENERAL))];
  await irA(page, formatear(copy.coordinacion.abrirEtiqueta, { nombre: 'Luis' }));
  await expect(visible(page, `text=${copy.coordinacion.queHizo}`)).toBeVisible();
  hallazgos.push(...(await medir(page, 'Detalle de Coordinación', GENERAL)));
  await abrirPanel(page);
  hallazgos.push(...(await medir(page, 'Panel de demo', GENERAL)));
  test.info().attach('hallazgos', { body: JSON.stringify(hallazgos, null, 2), contentType: 'application/json' });
  expect(hallazgos).toEqual([]);
});

test('Administración: entrar y la pantalla (P18)', async ({ page, request }) => {
  const t = copy.administracion;
  await tocar(page, `[aria-label="${copy.entrada.administracion}"]`);
  await expect(visible(page, `[aria-label="${t.entrar.etiqueta}"]`)).toBeVisible();
  const hallazgos = [...(await medir(page, 'Entrar a Administración', GENERAL))];
  await visible(page, `[aria-label="${t.entrar.etiqueta}"]`).fill('clave-e2e');
  await irA(page, t.entrar.boton);
  await expect(visible(page, `text=${t.parametros.titulo}`)).toBeVisible();
  hallazgos.push(...(await medir(page, 'Administración', GENERAL)));
  await request.post('/api/admin/salir'); // sin efecto: la sesión es de la página; se cierra al terminar la prueba
  test.info().attach('hallazgos', { body: JSON.stringify(hallazgos, null, 2), contentType: 'application/json' });
  expect(hallazgos).toEqual([]);
});


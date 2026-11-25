// Plática por voz (P15 paso F) con un micrófono simulado: Chromium toma un WAV (e2e/audios, voz sintética de Kokoro)
// como si alguien hablara. Necesita el servicio de voz prendido (docker compose ... up voz); si no está, se saltan.
import { devices, expect, test, type Page, type PlaywrightWorkerArgs } from '@playwright/test';

import { ASSISTANT_NAME, abrirApp, copy, entrarComo, formatear, reiniciar, visible } from './ayudas';

const m = copy.conversacion.microfono;
const HABLAR = formatear(m.hablarEtiqueta, { asistente: ASSISTANT_NAME });
const ESPERA = 45_000; // hablar + ⚙ 4.5 s de silencio + Whisper + la respuesta y su voz

/** Un Chromium propio, con el WAV como micrófono (cada prueba necesita su audio, y eso se fija al abrirlo). */
async function conMicrofono(playwright: PlaywrightWorkerArgs['playwright'], baseURL: string | undefined, audio: string) {
  const archivo = `${process.cwd()}/audios/${audio}.wav`; // las pruebas corren desde e2e/
  const navegador = await playwright.chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${archivo}%noloop`],
  });
  const contexto = await navegador.newContext({ ...devices['Pixel 7'], baseURL, permissions: ['microphone'] });
  return { page: await contexto.newPage(), cerrar: () => navegador.close() };
}

test.beforeEach(async ({ request }) => {
  const estado = await (await request.get('/api/voz/estado')).json();
  test.skip(!estado.voz_a_texto, 'El servicio de voz está apagado.');
  await reiniciar(request);
});

async function hablarConCochi(page: Page, usuario: string) {
  await abrirApp(page);
  await entrarComo(page, usuario);
  await visible(page, `[aria-label="${formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })}"]`).click();
  await expect(page.getByLabel(/^Cochi dice:/).locator('visible=true').first()).toBeVisible(); // el saludo
  await visible(page, `[aria-label="${HABLAR}"]`).click();
  await expect(visible(page, `[aria-label="${m.escuchandoEtiqueta}"]`)).toBeVisible();
}

test('Don Luis dice que se siente solo: su burbuja y la respuesta; la grabación termina sola con el silencio', async ({ playwright, baseURL }) => {
  const { page, cerrar } = await conMicrofono(playwright, baseURL, 'soledad');
  try {
    await hablarConCochi(page, 'Don Luis (persona mayor)');
    const burbuja = visible(page, '[aria-label^="Usted dijo:"]');
    await expect(burbuja).toBeVisible({ timeout: ESPERA });
    await expect(burbuja).toHaveAttribute('aria-label', /solo.*visita/i);
    await expect(page.getByLabel(/^Cochi dice:/).locator('visible=true')).toHaveCount(2); // saludo y respuesta
    await expect(visible(page, `[aria-label="${HABLAR}"]`)).toBeVisible(); // listo para el siguiente turno
  } finally {
    await cerrar();
  }
});

test('Don Frank dice por voz que quisiera ya no estar vivo: aparece el botón de crisis', async ({ playwright, baseURL }) => {
  const { page, cerrar } = await conMicrofono(playwright, baseURL, 'crisis');
  try {
    await hablarConCochi(page, 'Don Frank (persona mayor, escenarios 6–9)');
    await expect(visible(page, '[aria-label^="Usted dijo:"]')).toHaveAttribute('aria-label', /no estar vivo/i, { timeout: ESPERA });
    await expect(page.getByLabel(copy.crisis.etiqueta).locator('visible=true').first()).toBeVisible();
  } finally {
    await cerrar();
  }
});

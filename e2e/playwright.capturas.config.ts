import { defineConfig, devices } from '@playwright/test';

import base from './playwright.config';

/**
 * Capturas del manual de la demo (P11): recorre los escenarios de docs/05 y guarda una imagen por paso en
 * docs/capturas/ (montada en /capturas dentro del contenedor). No es una prueba más: se corre aparte con
 * `./e2e/correr.sh -c playwright.capturas.config.ts`.
 */
export default defineConfig({
  ...base,
  testDir: './capturas',
  timeout: 120_000,
  reporter: [['list']],
  use: {
    ...base.use,
    ...devices['Pixel 7'],
    deviceScaleFactor: 1.5, // nítidas sin pesar tanto en el repo
    screenshot: 'off',
    trace: 'off',
  },
});

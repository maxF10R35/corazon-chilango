import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas en pantalla (P10): escenarios 1 a 5 de docs/05 y medición de accesibilidad, en un celular simulado
 * (Pixel 7). Todas comparten la misma demo, así que corren una por una y cada una empieza reiniciando los datos.
 * Se corren con `./e2e/correr.sh` (Docker, imagen oficial de Playwright; ver e2e/README.md).
 */
export default defineConfig({
  testDir: './pruebas',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4173',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node servidor.mjs',
    url: 'http://localhost:4173/api/health',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});

# Pruebas en pantalla (P10)

Recorren la app como lo haría una persona, en un celular simulado (Pixel 7), con Playwright dentro de Docker.

- `pruebas/escenarios.spec.ts`: los escenarios 1 a 5 de `docs/05_guion_demo.md`, paso por paso, todo desde la
  interfaz y el Panel de demo. Por la API, los mismos escenarios están en `api/tests/test_escenarios.py`.
- `pruebas/accesibilidad.spec.ts`: en las pantallas principales de cada perfil mide que todo lo que se toca tenga
  nombre para el lector de pantalla, que mida al menos 56 dp y que la letra sea de al menos 18 pt para la persona
  mayor y 16 pt en las demás vistas (docs/04 §6). El contraste de colores se prueba en `app/__tests__/tema.test.ts`.
- `pruebas/voz.spec.ts` (P15): la plática por voz con un **micrófono simulado**. Chromium toma un WAV de
  `audios/` como si alguien hablara; son frases ficticias con la voz «alex» de Kokoro, generadas con
  `audios/generar_audios.py`. Se prueban dos cosas: que la burbuja muestre lo que se entendió y que una frase de
  crisis dicha por voz haga aparecer el botón de crisis. Necesitan el servicio de voz prendido
  (`docker compose -f compose.yaml -f compose.gpu.yaml up -d voz`); si está apagado, se saltan.

## Cómo se corren

Desde la raíz del repo (necesita Docker y las dependencias de `app/` instaladas):

```bash
./e2e/correr.sh                         # todas
./e2e/correr.sh pruebas/escenarios      # solo los escenarios
```

El script:
1. exporta la web de la app apuntando a `/api` (en `e2e/.web`);
2. levanta una **API aislada** (`api-e2e`, base temporal: no toca la demo de nadie) y corre las pruebas en la imagen
   oficial `mcr.microsoft.com/playwright:v1.52.0-noble` (la primera vez se descarga, ~2 GB);
3. al terminar apaga **solo** `api-e2e` (no usa `docker compose down`, que también apagaría la API de la demo).

El reporte queda en `e2e/playwright-report/index.html`; si algo falla, con captura y traza.

## Capturas del manual

`capturas/manual.spec.ts` recorre los escenarios de `docs/05` y guarda una imagen por paso en `docs/capturas/` (las
que usa `docs/MANUAL_DEMO.md`). No corre con las pruebas; se regeneran así:

```bash
./e2e/correr.sh -c playwright.capturas.config.ts
```

## Privacidad

Las pláticas de prueba pasan por `servidor.mjs` hacia la API; el servidor no escribe registros y la API no guarda
el texto (CLAUDE.md, regla 1). Todos los datos son ficticios.

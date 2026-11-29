#!/usr/bin/env bash
# Pruebas en pantalla (P10). Exporta la web apuntando a /api y corre Playwright en Docker contra una API aislada
# (base temporal: no toca la demo de nadie). Uso, desde la raíz del repo:
#   ./e2e/correr.sh                     → todas las pruebas
#   ./e2e/correr.sh pruebas/escenarios  → solo los escenarios (se pasa tal cual a `playwright test`)
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -d app/node_modules ]; then
  echo "Faltan las dependencias de la app: corra primero «cd app && npm install»." >&2
  exit 1
fi
if [ ! -d e2e/node_modules ]; then
  echo "0/3 · Instalando las dependencias de las pruebas (Playwright, versión fija del package-lock)…"
  (cd e2e && npm ci --no-audit --no-fund >/dev/null)
fi

echo "1/3 · Exportando la web para las pruebas…"
(cd app && EXPO_PUBLIC_API_URL=/api npx expo export --platform web --output-dir ../e2e/.web >/dev/null)

limpiar() {
  # Solo las APIs de las pruebas: `docker compose down` también apagaría la API de la demo si está corriendo.
  docker compose --profile e2e stop api-e2e api-e2e-real mailpit >/dev/null 2>&1 || true
  docker compose --profile e2e rm -f api-e2e api-e2e-real mailpit >/dev/null 2>&1 || true
}
trap limpiar EXIT

echo "2/3 · Corriendo las pruebas en Docker (la primera vez descarga la imagen de Playwright, ~2 GB)…"
if [ "${MODO_E2E:-demo}" = "real" ]; then
  # P21: contra la API en modo real (base vacía, sin demo). Las pruebas del modo real se saltan si no es así.
  # P23: los correos de esa API llegan al buzón de pruebas (Mailpit); las pruebas los leen ahí. No salen a internet.
  docker compose --profile e2e up -d mailpit api-e2e-real >/dev/null
  docker compose --profile e2e run --rm -e API_E2E=http://api-e2e-real:8000 -e MODO_E2E=real -e MAILPIT=http://mailpit:8025 \
    e2e npx playwright test "$@"
else
  docker compose --profile e2e run --rm e2e npx playwright test "$@"
fi

echo "3/3 · Listo. Reporte: e2e/playwright-report/index.html"

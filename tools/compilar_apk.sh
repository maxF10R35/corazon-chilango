#!/usr/bin/env bash
# Compila el APK de P17 con las herramientas de Windows (Gradle no corre dentro de WSL; ver docs/INSTALAR_APK.md).
# Desde la raíz del repositorio:
#   ./tools/compilar_apk.sh                    → servidor por omisión: la IP Wi-Fi de esta computadora
#   ./tools/compilar_apk.sh http://IP:8000     → otra dirección por omisión (igual se cambia en la app)
# El APK queda en entregas/ (fuera de git). Una compilación a la vez: no corra otras compilaciones pesadas al mismo tiempo.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p entregas
args=(-Origen "$(wslpath -w app)" -Salida "$(wslpath -w entregas)")
if [ $# -ge 1 ]; then args+=(-Servidor "$1"); fi
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(wslpath -w tools/compilar_apk.ps1)" "${args[@]}"

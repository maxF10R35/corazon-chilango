# Corazón Chilango (antes AdultCare) · prototipo demostrable

Acompañamiento por voz para personas mayores que viven solas, con seguimiento familiar trazable.
Piloto Coyoacán, **datos ficticios**. Grupo 602.

> Empieza por `GUIA_DE_ARRANQUE.md`. Para trabajar con Claude Code: `prompts/README.md`.

## Estructura
| Carpeta | Contenido |
|---------|-----------|
| `CLAUDE.md` | Memoria del proyecto para Claude Code (reglas no negociables, arquitectura, comandos) |
| `docs/` | Especificación: contexto, proceso y reglas, diccionario, permisos, pantallas y lenguaje, guion de demo, decisiones, backlog, bitácora; `ARQUITECTURA.md` (componentes, un turno de plática, implementado / simulado / futuro), `MANUAL_DEMO.md` (arranque desde cero y guion con capturas), `USO_DE_IA.md` (declaración), `DECISIONES_PENDIENTES.md` (lista final), `API.md` y `REPORTE_CALIDAD.md` |
| `docs/referencias/` | Documentos originales del equipo y capturas |
| `prompts/` | Prompts P00–P11 por fase y plantillas |
| `.claude/commands/` | Comandos: `/revisar-lenguaje`, `/verificar-privacidad`, `/cerrar-fase`, `/ensayar-demo` |
| `data/seed/` | Datos ficticios, umbrales de reglas, guion del asistente, léxicos |
| `tools/` | `check_lenguaje.py` (revisión de lenguaje prohibido) y `verificar_diccionario.py` (docs/02 §1 contra los modelos) |
| `api/` | FastAPI + SQLModel + SQLite (TPS, CRM, MIS) · pruebas con pytest |
| `app/` | Expo (React Native) + TypeScript, con soporte web para la demo |
| `e2e/` | Pruebas en pantalla con Playwright en Docker: escenarios 1–5 y accesibilidad (`./e2e/correr.sh`, ver `e2e/README.md`) |
| `_legacy_adultcare/` | Código previo de AdultCare (solo lectura) |

## Requisitos
- Node 20 o superior (probado con 24) y npm.
- Para la API, **una** de estas opciones:
  - **Docker Desktop** con integración WSL (no requiere Python local). Es la opción probada en P01.
  - **Python 3.11+ con venv**: en Ubuntu/WSL instale primero `sudo apt install -y python3.12-venv`,
    o use `uv` (`uv venv` no necesita ese paquete).

## Arranque

### 1. API → http://localhost:8000/docs

Con Docker (desde la raíz):
```bash
docker compose up api                       # recarga al guardar; Ctrl+C para detener
docker compose run --rm api pytest -q       # pruebas
```

Con entorno virtual (desde `api/`):
```bash
# WSL / Linux
python3 -m venv .venv && source .venv/bin/activate      # o: uv venv && source .venv/bin/activate
pip install -r requirements.txt                          # o: uv pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
pytest -q
```
```powershell
# Windows PowerShell
py -3.12 -m venv .venv; .venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --port 8000
```

### 2. App → http://localhost:8081
```bash
cd app
npm install
cp .env.example .env            # PowerShell: Copy-Item .env.example .env
npx expo start --web            # demo en el navegador
```
Revisiones antes de cerrar una fase: `npx tsc --noEmit`, `npx expo-doctor` y, desde la raíz,
`python3 tools/check_lenguaje.py app/src`, `python3 tools/verificar_diccionario.py` y `./e2e/correr.sh` (pruebas en
pantalla, en Docker). Para agregar paquetes use `npx expo install <paquete>`
(elige versiones compatibles con el SDK).

### 3. Probar en Android (opcional)
La demo principal es en el navegador. Para Android, `EXPO_PUBLIC_API_URL` en `app/.env` debe apuntar a la
computadora donde corre la API:

| Dónde corre la app | `EXPO_PUBLIC_API_URL` | Cómo abrirla |
|--------------------|-----------------------|--------------|
| Emulador de Android Studio (Windows) | `http://10.0.2.2:8000` | Instale Expo Go en el emulador, `npx expo start` y abra la URL `exp://` que aparece |
| Celular físico | `http://<IP de la laptop en el Wi-Fi>:8000` | `npx expo start --tunnel` y escanee el QR con Expo Go |
| APK para la defensa | igual que celular físico | `npx eas-cli@latest build -p android --profile preview` (se compila en la nube; requiere cuenta gratuita de Expo) |

WSL2 usa una red interna (172.x): el celular **no** llega a la API en WSL salvo que active
`networkingMode=mirrored` en `%UserProfile%\.wslconfig` (y reinicie WSL con `wsl --shutdown`) o publique el
puerto con Docker Desktop, que ya lo expone en Windows. Permita el puerto 8000 en el firewall de Windows.

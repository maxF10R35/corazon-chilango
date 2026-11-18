# P01 · Esqueleto del monorepo

```
Fase 1 del backlog (docs/07_backlog.md). Crea el esqueleto del monorepo descrito en CLAUDE.md §2.

Contexto: el código previo de la app (React Native + TypeScript: App.tsx, Styles, RenderItem) está
en _legacy_adultcare/. Inspecciónalo primero y dame una tabla: archivo · qué contiene · ¿se reutiliza
en app/src? (sí / adaptado / no) · por qué. Es de solo lectura: NO lo borres, muevas ni modifiques.
Lo que se reutilice se copia a app/src y se adapta al tema y a los textos de src/copy/es-MX.ts.

Tareas:
1. api/  — FastAPI + SQLModel + SQLite + pytest.
   - Estructura: app/main.py, app/db.py, app/config.py, app/models/, app/domain/,
     app/routers/, app/conversation/, tests/.
   - requirements.txt con versiones fijadas compatibles con Python 3.11+.
   - GET /health → {"status":"ok","app":"Corazón Chilango","modo":"demo"}.
   - CORS abierto solo para localhost:8081 y la IP LAN configurable en .env.
   - .env.example (DATABASE_URL=sqlite:///./demo.db, SEED_DIR=../data/seed).
2. app/  — Expo (última versión estable del SDK) con TypeScript y soporte web.
   - Estructura: src/copy/es-MX.ts (con APP_NAME), src/theme/, src/screens/, src/components/,
     src/api/client.ts (lee EXPO_PUBLIC_API_URL), src/state/, src/navigation/.
   - Pantalla temporal que llama a /health y muestra el resultado.
3. Raíz: .gitignore (Python, Node, Expo, .env, *.db), README.md con cómo arrancar ambos,
   y .vscode/extensions.json recomendando: Python, Pylance, ESLint, Prettier, Expo Tools.
4. git init si no existe, y primer commit.

Restricciones: no implementes modelos ni reglas todavía. No agregues librerías que no uses en esta fase.
Trabajo en Windows con WSL; si algún comando difiere, dame ambas versiones.

Muéstrame el plan antes de ejecutar.
```

**Cómo verifico**
- `cd api && uvicorn app.main:app --reload --port 8000` → abre http://localhost:8000/docs.
- `cd app && npx expo start --web` → la pantalla muestra "ok".
- `git log` tiene el primer commit.

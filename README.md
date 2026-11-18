# Corazón Chilango (antes AdultCare) · prototipo demostrable

Acompañamiento por voz para personas mayores que viven solas, con seguimiento familiar trazable.
Piloto Coyoacán, **datos ficticios**. Grupo 602.

> Empieza por `GUIA_DE_ARRANQUE.md`. Para trabajar con Claude Code: `prompts/README.md`.

## Estructura
| Carpeta | Contenido |
|---------|-----------|
| `CLAUDE.md` | Memoria del proyecto para Claude Code (reglas no negociables, arquitectura, comandos) |
| `docs/` | Especificación: contexto, proceso y reglas, diccionario, permisos, pantallas y lenguaje, guion de demo, decisiones, backlog, bitácora |
| `docs/referencias/` | Documentos originales del equipo y capturas |
| `prompts/` | Prompts P00–P11 por fase y plantillas |
| `.claude/commands/` | Comandos: `/revisar-lenguaje`, `/verificar-privacidad`, `/cerrar-fase`, `/ensayar-demo` |
| `data/seed/` | Datos ficticios, umbrales de reglas, guion del asistente, léxicos |
| `tools/` | `check_lenguaje.py` (revisión de lenguaje prohibido) |
| `api/`, `app/` | Se crean con los prompts P01 en adelante |

## Arranque (después de P01)
```bash
cd api && python -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000        # http://localhost:8000/docs
cd ../app && npm install && npx expo start --web  # http://localhost:8081
```

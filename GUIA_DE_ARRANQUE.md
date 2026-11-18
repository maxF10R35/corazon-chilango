# Guía de arranque · Corazón Chilango (antes AdultCare)

Para: el equipo (Grupo 602). Contenido: diagnóstico, decisiones, flujo de trabajo y cómo arrancar en VS Code
con Claude Code.

---

## 1. Diagnóstico

**Dónde están.** El diseño funcional es sólido: proceso con decisiones A/B/C, estados de alerta, matriz de
permisos, diccionario de datos y escenarios. El docente lo reconoce como el más completo del grupo.

**El riesgo principal.** Lo señaló el propio docente: *quedarse en documento perfecto sin nada que se pueda demostrar*.
Las pantallas actuales además contradicen el diseño. Muestran semáforos, puntajes, "telemetría", ubicación, sueño
y adherencia, datos que el sistema dice no recolectar.

**Qué hay que lograr en esta etapa.** Un prototipo donde se vea **una conversación completa hasta el cierre de una alerta
o de una sesión**, con pantallas que coincidan con el documento. Para la defensa oral, la respuesta a "¿quién confirma
la atención y qué pasa si nadie responde?" debe poder **verse en pantalla**, no solo contarse.

**Paralelo con GeoCost.** Es el mismo patrón que ya dominas: front → FastAPI → base SQL, con la lógica de negocio
en un dominio probado y la UI como capa delgada. Cambian el front (Expo/React Native en lugar de React web) y el foco
(privacidad y trazabilidad en lugar de precisión de tarifa).

## 2. Decisiones que tomé (puedes cambiarlas)

| Decisión | Elegí | Por qué | Alternativa |
|----------|-------|---------|-------------|
| Tipo de prototipo | Web/app funcional con datos ficticios | El docente lo acepta y es lo más convincente en defensa | Figma clicable (más rápido, menos creíble) |
| Front | **Expo (React Native + TS) con soporte web** | Reusa tu trabajo en .tsx; corre en navegador para proyectar y en el teléfono con Expo Go | Streamlit (más simple, pero se ve "de laboratorio") |
| Back | **FastAPI + SQLModel + SQLite** | Igual que GeoCost; SQLite no requiere instalar nada | Firebase (el doc original), pero complica auditoría y relaciones |
| Voz | **Simulada**: texto + frases sugeridas, y el asistente responde en voz alta | Determinista en la demo, sin costo ni llaves de API; su propia tabla dice "conversación simulada" | Web Speech API (fase opcional) |
| Clasificador | **Palabras clave con confianza** detrás de una interfaz | Predecible para la demo; se cambia por un LLM sin tocar el resto | LLM real desde ya (costo, variabilidad, privacidad) |
| Regla de crisis (R4) | **Léxico determinista separado** del clasificador | Es la respuesta a la pregunta escrita 1 del docente, y además se ve en el código | — |
| Tiempo | **Reloj simulado** | Sin él no se pueden mostrar vencimientos de 24 h en una defensa de 10 min | — |
| Autenticación | Simulada (elegir usuario ficticio) | No aporta a la evaluación; se declara | Firebase Auth |
| "Seguimiento humano" | **Coordinación del piloto** con acceso mínimo | El docente exige rol, permisos, registro y plazos | — |
| Nombre | Constante `APP_NAME = "Corazón Chilango"` | La retro ya usa el nombre nuevo; cambiarlo es una línea | Mantener AdultCare |

## 3. Flujo de trabajo

```
 Equipo (documento)                         Tú + Claude Code (prototipo)
 ───────────────────                        ─────────────────────────────
 Validar docs/01–06 con el equipo ─────┐
                                       ├──► P00 Reconocimiento (sin código)
                                       │    P01 Esqueleto (api + app)
 Redactar respuestas escritas          │    P02 Modelos + datos semilla
 (base: docs/06) ◄─────────────────────┤    P03 Reglas + estados + plazos   ◄── pruebas primero
                                       │    P04 Conversación + privacidad
 Sección "Decisiones de la etapa       │    P05 API con permisos
 final" (base: docs/06 §C)             │    P06 App base (tema, textos, permisos)
                                       │    P07 Persona mayor
 Corregir capturas del documento ◄─────┤    P08 Familiar
 con las nuevas pantallas              │    P09 Coordinación + panel de demo
                                       │    P10 Calidad (escenarios, lenguaje, accesibilidad)
 Declaración de uso de IA ◄────────────┴─── P11 Documentación + bitácora
                                            ▼
                                 Ensayo de defensa con docs/05_guion_demo.md
```

**Cadencia sugerida** (6–9 sesiones de 2–3 h):
- Sesión 1: P00–P02 · Sesión 2: P03 · Sesión 3: P04–P05 (el backend completo ya se puede demostrar desde /docs).
- Sesiones 4–6: P06–P09 · Sesión 7: P10–P11 · Sesión 8: ensayo y ajustes.
- **Hito de seguridad:** al terminar P05 ya tienen algo demostrable (Swagger + escenarios). Si el tiempo se acorta,
  la app puede quedarse en P07–P08 y el escenario 2 se muestra con el panel de demo.

## 4. Arranque en VS Code (paso a paso)

**Requisitos**: Python 3.11+, Node LTS, Git, `unzip`, VS Code y la extensión de Claude Code. En Windows trabaja
dentro de WSL (Ubuntu), como en APP_FAST.

**Nombre de la carpeta**: `corazon-chilango`, sin acento ni espacios. Con acentos o espacios en la ruta suelen fallar
venv, Expo y algunos scripts. El nombre visible de la app ("Corazón Chilango") está en la constante `APP_NAME`.

**Estrategia**: renombras `proyectos/adultcare` a `proyectos/corazon-chilango`, mueves lo que ya tenías a
`_legacy_adultcare/` (se conserva y Claude Code lo revisa en P01 para reutilizar componentes) y descomprimes el kit en
la raíz. Si la carpeta ya era un repo git, el historial se conserva.

### 4.1 Comandos (terminal de WSL)

```bash
# ── 0. Ajusta estas dos rutas ───────────────────────────────────────────────
PROY=~/proyectos                                              # carpeta donde está "adultcare"
ZIP=/mnt/c/Users/TU_USUARIO/Downloads/corazon-chilango-kit.zip  # dónde se descargó el kit

# ── 1. Revisa el estado del proyecto actual ─────────────────────────────────
cd "$PROY/adultcare"
git status 2>/dev/null || echo "No es repositorio git (está bien)"
# Si es repo y hay cambios sin guardar:
# git add -A && git commit -m "chore: estado final de AdultCare antes del cambio de nombre"

# ── 2. Renombra la carpeta ──────────────────────────────────────────────────
cd "$PROY"
mv adultcare corazon-chilango
cd corazon-chilango

# ── 3. Mueve el código anterior a _legacy_adultcare (deja .git en la raíz) ──
mkdir -p _legacy_adultcare
find . -mindepth 1 -maxdepth 1 ! -name .git ! -name _legacy_adultcare -exec mv {} _legacy_adultcare/ \;
rm -rf _legacy_adultcare/node_modules _legacy_adultcare/.expo   # pesan y se regeneran

# ── 4. Descomprime el kit en la raíz ────────────────────────────────────────
command -v unzip >/dev/null || sudo apt install -y unzip
TMP=$(mktemp -d)
unzip -q "$ZIP" -d "$TMP"
cp -a "$TMP/corazon-chilango/." .      # el "/." copia también .claude/ y .gitignore
rm -rf "$TMP"
ls -A                                  # debes ver: .claude CLAUDE.md GUIA_DE_ARRANQUE.md README.md
                                       # _legacy_adultcare data docs prompts tools

# ── 5. Verifica herramientas ────────────────────────────────────────────────
python3 --version     # 3.11 o superior (ver nota abajo)
node --version        # v20 o v22 (LTS)
git --version
python3 tools/check_lenguaje.py data/seed/conversacion_guion.json   # → errores: 0

# ── 6. Git: primer commit con el nuevo nombre ───────────────────────────────
[ -d .git ] || git init -b main
git add -A
git commit -m "chore: kit de arranque Corazón Chilango; código previo en _legacy_adultcare"

# ── 7. Abre VS Code conectado a WSL ─────────────────────────────────────────
code .
```

**Notas**
- **Python 3.10** (Ubuntu 22.04): `sudo apt install -y python3.11 python3.11-venv` y usa `python3.11` donde la guía dice
  `python`. Otra opción es avisarle a Claude Code en P01 que use 3.10. En cualquier caso instala `python3-venv`.
- **Rendimiento**: si tu carpeta `proyectos` está en `/mnt/c/...`, `npm install` y Expo van lentos. Si puedes, mueve el
  proyecto a `~/proyectos` (el disco de Linux).
- **Repo remoto**: si ya existía en GitHub como `adultcare`, renómbralo con `gh repo rename corazon-chilango`
  (o desde Settings en GitHub). Luego revisa con `git remote -v`; GitHub redirige la URL anterior, pero conviene
  actualizarla: `git remote set-url origin https://github.com/TU_USUARIO/corazon-chilango.git`. Si no existía:
  `gh repo create corazon-chilango --private --source=. --push`.

### 4.2 Equivalente en PowerShell (si un compañero no usa WSL)

```powershell
$PROY = "$HOME\proyectos"
$ZIP  = "$HOME\Downloads\corazon-chilango-kit.zip"
Set-Location $PROY
Rename-Item adultcare corazon-chilango
Set-Location corazon-chilango
New-Item -ItemType Directory _legacy_adultcare | Out-Null
Get-ChildItem -Force | Where-Object { $_.Name -notin @('.git','_legacy_adultcare') } | Move-Item -Destination _legacy_adultcare
Remove-Item -Recurse -Force _legacy_adultcare\node_modules, _legacy_adultcare\.expo -ErrorAction SilentlyContinue
$TMP = Join-Path $env:TEMP "cc-kit"; Expand-Archive $ZIP -DestinationPath $TMP -Force
Get-ChildItem "$TMP\corazon-chilango" -Force | Copy-Item -Destination . -Recurse -Force
Remove-Item -Recurse -Force $TMP
if (-not (Test-Path .git)) { git init -b main }
git add -A; git commit -m "chore: kit de arranque Corazón Chilango; código previo en _legacy_adultcare"
code .
```

### 4.3 Primeros pasos en Claude Code
1. Abre el panel de Claude Code. **No uses `/init`**: el `CLAUDE.md` ya está escrito y `/init` lo sobrescribiría
   con uno genérico. Para confirmar que lo cargó, escribe `/memory`: debe aparecer `./CLAUDE.md`.
2. Escribe `/` y confirma que aparecen `/revisar-lenguaje`, `/verificar-privacidad`, `/cerrar-fase` y `/ensayar-demo`.
3. Abre `prompts/P00_reconocimiento.md`, copia el bloque de código y pégalo **en modo plan** (`Shift+Tab`).
4. Sigue el ritual de `prompts/README.md` en cada fase. Cierra cada fase con `/cerrar-fase N`.
5. Repo **privado** en tu cuenta personal (mismo criterio que GeoCost); comparte acceso con el equipo.

No corras `check_lenguaje.py` sobre `docs/`: ahí los términos prohibidos aparecen a propósito, para documentarlos.

## 5. Ingeniería de prompts aplicada

Cada prompt del kit sigue la misma estructura, y te conviene mantenerla en los que escribas tú:

1. **Rol** acotado ("ingeniero senior", "QA y revisor de ética de datos").
2. **Contexto por referencia**, no por copia: "lee docs/01 §3". Así hay una sola fuente de verdad y menos contexto gastado.
3. **Tarea en pasos numerados** con nombres de archivos y funciones concretos.
4. **Restricciones explícitas**, sobre todo las negativas ("no agregues estados", "no guardes texto").
5. **Criterio de aceptación verificable** (pruebas específicas, escenario de docs/05).
6. **Puntos de control**: "muéstrame el plan antes de ejecutar", "no cambies pruebas sin avisar".
7. **Verificación humana** fuera del prompt ("Cómo verifico"). Que Claude diga "ya quedó" no cuenta como evidencia.

Errores típicos que evita este kit: pedir "haz la app" de un jalón, que Claude invente reglas que el documento no dice,
textos regados por los componentes (imposible auditar el lenguaje) y lógica de tiempo con `now()`, que no se puede demostrar.

## 6. Riesgos y cómo cubrirlos

| Riesgo | Señal | Cobertura |
|--------|-------|-----------|
| La demo falla en vivo | API caída, datos sucios | Panel de demo → Reiniciar; ensayar con `/ensayar-demo`; grabar un video de respaldo |
| Lenguaje clínico se cuela | Palabras de la lista | `check_lenguaje.py` en cada cierre de fase |
| Se guarda texto sin querer | Logs, columnas de texto | `test_privacidad.py` + `/verificar-privacidad` |
| Claude Code se desvía de los docs | Estados o campos nuevos | CLAUDE.md §1 "si no coinciden, detente y pregunta"; revisar el plan |
| El docente pide cambio de reglas | Umbrales nuevos | Están en `config_reglas.json`; se cambia sin tocar código |
| Contenido sensible en R4 | Frases de crisis | El léxico es un placeholder: validarlo con especialistas; mostrar el escenario 6 solo si el docente lo aprueba |

## 7. Lo que el equipo debe decidir (no lo resuelve Claude Code)

1. Validar el rol de **Coordinación del piloto** (docs/06 §A): quién, horario y si entra al MVP. Es una de las
   preguntas abiertas de su propio documento.
2. Confirmar la propuesta sobre **historial tras fallecimiento** (docs/06 §B.2).
3. Confirmar la **taxonomía** de señales (cambié "ansiedad" por "inquietud" y quité "confusión" para no sugerir
   deterioro cognitivo).
4. Decidir si para alertas **alta prioridad** se avisa al alterno al mismo tiempo que al principal. Lo recomiendo,
   pero cambia su regla actual.
5. Revisar el **nombre y el tono**. "Corazón Chilango" es cálido y local, una ventaja para el piloto en CDMX. Conviene
   que el logo y el tono de la app lo reflejen y que el trato sea de "usted".

## 8. Fuentes verificadas
- Línea de la Vida 800 911 2000: servicio nacional gratuito 24 h de orientación en salud mental, operado por CONASAMA
  (Secretaría de Salud). Verificado en noviembre de 2026 en medios nacionales; citen la página oficial de gob.mx en el documento.
- Línea Plateada (Consejo Ciudadano CDMX, personas 60+): 55 5533 5533. Es opcional; verifíquenla antes de usarla.

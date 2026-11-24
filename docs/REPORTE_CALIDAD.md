# Reporte de calidad · P10

Revisión de calidad del prototipo (fase 10, `prompts/P10_e2e_calidad.md`), hecha el 23 de noviembre de 2026 sobre la
versión que termina en el commit de este reporte. Todo con datos ficticios.

**Alcance**: escenarios de la demo por la API y en pantalla, privacidad, lenguaje y mensajes (app y guion de Cochi),
accesibilidad (letra, objetivos táctiles, nombres para lector de pantalla, color, contraste) y coherencia entre
`docs/02 §2` y las pantallas.

**Regla de la fase**: lo de severidad **alta** se mostró al equipo antes de corregirlo; lo demás se corrigió y queda
aquí. 🔎 = texto de crisis que sigue pendiente de validar con especialistas.

## Resumen

| Área | Hallazgos | Alta | Media | Baja / info | Corregidos | Pendientes |
|------|-----------|------|-------|-------------|------------|------------|
| Pruebas de escenarios | 3 | 0 | 2 | 1 | 3 | 0 |
| Privacidad | 1 | 1 | 0 | 0 | 1 | 0 |
| Lenguaje y mensajes | 6 | 1 | 2 | 3 | 4 | 0 (2 sin cambio a propósito) |
| Accesibilidad | 4 | 0 | 1 | 3 | 2 | 1 (1 sin cambio a propósito) |
| Coherencia docs/02 ↔ pantallas | 6 | 0 | 0 | 6 | 6 | 0 |
| **Total** | **20** | **2** | **5** | **13** | **16** | **1** |

Resultado final de las pruebas (base y reloj reiniciados en cada escenario):

| Prueba | Resultado |
|--------|-----------|
| `docker compose run --rm api pytest -q` | 675 pasan, 7 xfail, 1 saltada |
| `cd app && npx jest` | 233 pasan |
| `./e2e/correr.sh` (en pantalla, Docker) | 9 pasan: escenarios 1 a 5 y 3 de accesibilidad |
| `python3 tools/check_lenguaje.py app/src data/seed/conversacion_guion.json` | 0 errores, 0 advertencias |
| `pytest -q tests/test_privacidad.py` | 9 pasan |

## Hallazgos

| ID | Área | Hallazgo | Severidad | Estado | Evidencia |
|----|------|----------|-----------|--------|-----------|
| P-1 | Privacidad | La voz de Cochi podía usar una **voz de red** (en Chrome, `localService: false`): el navegador mandaba a un servidor externo el texto leído, que lleva nombres («¡Buenos días, Carmen!»). Contradecía Permisos y docs/02 («nunca se envía nombre al proveedor de voz») | Alta | Corregido, con aprobación: solo voces del aparato; sin voz en español, Cochi solo escribe y lo dice | `503511b` · `app/src/voz/voz.ts` |
| L-1 | Mensajes | `crisis.inminente` 🔎 prometía que Coordinación se comunicaría «lo antes posible», aun fuera de su horario | Alta | Corregido, con aprobación: «…y también a la Coordinación del piloto». Se conserva «o tocan la puerta» (regla 8 de docs/08 §4) | `15d45a8` |
| L-2 | Lenguaje | «ahorita» en tres textos de crisis 🔎: en la CDMX también significa «al rato» | Media | Corregido: «ahora mismo» o se quita | `2cff054` |
| L-3 | Mensajes | `crisis.apoyo_dolor` 🔎 afirmaba una consecuencia médica («cambia la forma de atenderle») | Media | Corregido: «…cuénteselo a su médico: es importante que lo sepa.» | `2cff054` |
| L-4 | Mensajes | Cierre «¡Al rato nos hablamos!»: suena a que Cochi llamará, y Cochi no inicia pláticas | Baja | Corregido: «Aquí estoy cuando quiera platicar.» | `2cff054` |
| L-5 | Lenguaje | «levántese despacito» 🔎: diminutivo | Baja | Sin cambio (decisión del equipo): en la CDMX es habitual y amable, no infantil | — |
| L-6 | Lenguaje | `check_lenguaje` sobre `api/app` marca una promesa prohibida | Info | Sin cambio: falso positivo, está en el comentario del filtro de salida que explica qué promesas bloquea | `api/app/conversation/filtro_salida.py:4` |
| A-1 | Accesibilidad | La pestaña activa solo se distinguía por el color (fondo y tinte; 1.2:1 de luminosidad entre fondos) — WCAG 1.4.1 | Media | Corregido: letra más gruesa y barra oscura bajo la activa | `f899d94` · `app/src/navigation/Pestanas.tsx` |
| A-2 | Accesibilidad | `primario` sobre `primarioSuave` (pestaña activa, opción elegida, avatar) se usaba sin estar en la prueba de contraste | Baja | Corregido: agregado a `PARES_DE_TEXTO` (4.95:1 y 11.08:1) | `f899d94` |
| A-3 | Accesibilidad | Texto auxiliar de 16 pt en las vistas del familiar, Coordinación y Panel (ayudas, fechas, notas) | Baja | **Pendiente** (decisión del equipo): cumple docs/04 §6 (la regla es para el texto base, 18 pt), pero los familiares también pueden ser personas mayores | `ESCALAS.general.chico` |
| A-4 | Accesibilidad | Botones deshabilitados con opacidad 0.55 tienen poco contraste | Info | Sin cambio: los controles inactivos están exentos (WCAG 1.4.3) y se anuncian como deshabilitados | `BotonGrande`, `Opcion` |
| T-1 | Pruebas | Los escenarios por la API estaban repartidos en 4 archivos; docs/05 decía que vivían en `test_escenarios.py` | Media | Corregido: escenarios 1 a 10 paso por paso, cada uno desde `POST /demo/reset` | `d08c59e` |
| T-2 | Pruebas | No había pruebas **en pantalla** (criterio de P10 en docs/07) | Media | Corregido: `e2e/` con Playwright en Docker, escenarios 1 a 5 | `f899d94` |
| T-3 | Pruebas | La prueba larga de la configuración inicial pasaba de 5 s con todas las suites en paralelo | Baja | Corregido: límite propio de 15 s | `f899d94` |
| C-1 | Coherencia | docs/02: el saludo sale de `Persona.nombre_pila` | Baja | Corregido en docs/02: nombre preferido confirmado de la ficha; si no hay, nombre de pila | este commit |
| C-2 | Coherencia | docs/02: «Días con plática» lo ve también la persona | Baja | Corregido en docs/02: solo el familiar principal (la persona no tiene esa pantalla) | este commit |
| C-3 | Coherencia | docs/02: «Se avisó a Marco…» lo ve también la persona | Baja | Corregido en docs/02: la persona solo ve el banner | este commit |
| C-4 | Coherencia | docs/02: solicitudes de acceso en «Ajustes» | Baja | Corregido en docs/02: están en «Mi familia» desde P07 | este commit |
| C-5 | Coherencia | docs/02, 04 y 05 hablan de «barras por día»; la app muestra una fila por día con ícono y palabra | Baja | Corregido en los tres docs | este commit |
| C-6 | Coherencia | 12 elementos en pantalla sin fila en docs/02 §2 (ver la tabla de abajo) | Baja | Corregido: filas agregadas | este commit |

## 1. Escenarios

- **Por la API** (`api/tests/test_escenarios.py`): escenarios 1 a 10 de docs/05. Cada prueba empieza con
  `POST /demo/reset` (base y reloj recién reiniciados, como «Antes de empezar: Panel de demo → Reiniciar datos») y
  cambia de persona con `X-Demo-User`. Los escenarios 1 a 5 van paso por paso, con el número del guion y su
  aserción; además la variante del Escenario 2 («No puedo atender») y una prueba de que ninguna frase queda en la BD.
  Mutaciones en la API (revocación, orden del aprobado, banner, teléfono de Coordinación): 4 de 4 detectadas.
- **En pantalla** (`e2e/pruebas/escenarios.spec.ts`): escenarios 1 a 5 en un celular simulado, todo desde la
  interfaz y el Panel de demo: 6 de 6 en 13 s. Se corren con `./e2e/correr.sh` contra una API aislada (no toca la
  demo de nadie).

## 2. Privacidad

`/verificar-privacidad`: un hallazgo (P-1, corregido). Sin hallazgos en:
- **API**: los modelos no tienen texto de las pláticas (las notas las escriben familiares o Coordinación; el único
  nombre que viene de una plática es el de la R5, excepción aprobada); sin `logger`, `print` ni escritura a archivos;
  las 11 cachés solo cargan configuración; la memoria de la plática guarda etiquetas y banderas, sin texto, y se borra
  al terminar; el léxico de crisis devuelve el patrón, no la frase, y no se guarda; los 422 no regresan lo enviado.
- **App**: sin AsyncStorage, localStorage, SecureStore, IndexedDB ni archivos; las burbujas solo viven en la pantalla
  de la plática; el estado global no guarda texto y se borra al cambiar de persona; sin `console.*`.
- **Proveedor externo**: la API no hace llamadas de red; los prompts del modo con IA solo llevan fichas
  (`[PERSONA]`, `[FAMILIAR_1]`), sin nombres ni identificadores.
- `pytest -q tests/test_privacidad.py`: 9 pasan.

## 3. Lenguaje y mensajes

`check_lenguaje` sin errores ni advertencias en `app/src` y en el guion. Revisión manual de todo `es-MX.ts`, del guion
de Cochi y de los textos de la API que se ven en el Panel (motivos de la bitácora) y de la semilla (rasgos de la
ficha, medicamentos): ningún texto promete atención de emergencia, diagnostica ni infantiliza, salvo los hallazgos
L-1 a L-5. Las frases sugeridas usan tú porque las dice la persona; la regla de usted aplica a lo que la app le dice.

## 4. Accesibilidad

**Medida en pantalla** (`e2e/pruebas/accesibilidad.spec.ts`), en 14 pantallas de los cuatro perfiles (entrada;
Platicar, plática, Mi familia, Ajustes y Permisos; Alertas, detalle, Resumen, Contactos y Cuenta; Pendientes, detalle
de Coordinación y Panel): **sin hallazgos**. Todo lo que se toca tiene nombre para el lector de pantalla y mide al
menos 56 × 56 dp; la letra es de al menos 18 pt en las pantallas de la persona mayor y de 16 pt en las demás. Se
comprobó que la medición sí detecta problemas subiendo los umbrales (200 dp y 30 pt): aparecen hallazgos.

**En el código**: todos los elementos tocables tienen rol y nombre; el campo de texto tiene etiqueta, ayuda y alto
mínimo; los estados de alerta llevan texto e ícono; las opciones, ícono de marcado; el interruptor, «Activo/Apagado».

**Contraste** (`app/__tests__/tema.test.ts`), combinaciones en uso. Texto: AA = 4.5:1 en la paleta normal, 7:1 en
alto contraste. Bordes y gráficos: 3:1.

| Texto o borde | Sobre | Normal | Alto contraste | Dónde |
|---------------|-------|--------|----------------|-------|
| texto | fondo / superficie | 16.09 / 17.13 | 21.00 | Todo el texto base |
| textoSecundario | fondo / superficie | 8.75 / 9.32 | 21.00 | Ayudas, hora de demo, leyenda |
| primario | fondo / superficie | 5.99 / 6.38 | 13.22 | Nombre de la app, botón secundario |
| **primario** | **primarioSuave** | **4.95** | **11.08** | Pestaña activa, opción elegida, avatar (nuevo en la prueba) |
| terciario | superficie | 9.13 | 13.12 | Tarjetas de aviso |
| accionBorde | superficie / accionSuave | 6.47 / 5.03 | 21.00 / 15.37 | Errores, tarjeta de R4 |
| sobrePrimario | primario | 6.38 | 13.22 | Botón principal |
| sobreAccion | accion | 6.24 | 7.65 | Botón de acción (texto oscuro sobre naranja) |
| sobreSos | sos | 6.46 | 9.91 | Botón SOS |
| texto | primarioSuave / terciarioSuave / accionSuave / neutro | 13.28 / 13.23 / 13.30 / 13.64 | 17.60 / 17.73 / 15.37 / 17.14 | Chips, banners, filas por día |
| borde (gráfico) | superficie / fondo | 4.48 / 4.20 | 21.00 | Campos, opciones |
| bordeFuerte (gráfico) | superficie | 17.13 | 21.00 | Tarjetas, botones |

Ninguna combinación en uso queda por debajo. El blanco sobre el naranja de acción (2.74:1) no se usa: sobre naranja
el texto siempre es oscuro.

## 5. Coherencia: docs/02 §2 ↔ pantallas

Se recorrieron las 47 filas: 42 coinciden con la pantalla; 5 estaban desactualizadas (C-1 a C-5, corregidas en el
doc). Elementos en pantalla que no tenían fila (C-6), agregados a docs/02 §2:

| Pantalla | Elemento | Dónde está en la app |
|----------|----------|----------------------|
| Entrada | Perfil, usuario de prueba y teléfono +52 de muestra | `screens/entrada/` |
| Ajustes | Repasar mis permisos con Cochi | `AjustesPersona.tsx` → `ConfiguracionCochi.tsx` |
| Conversación / configuración | Voz de Cochi, «Escuchar» y aviso sin voz local | `ConversacionPersona.tsx`, `BotonEscuchar.tsx`, `AvisoSinVoz.tsx` |
| B / C | «Su solicitud está pendiente» / «Ya está en la lista de {nombre}…» | `AvisoFamiliar.tsx` |
| C | Elegir a quién ver | `SeleccionPersona.tsx` |
| C | «Tomas confirmadas hoy» | `ResumenFamiliar.tsx` |
| Cuenta / Ajustes | Usuario de prueba y «Cambiar de usuario» | `CuentaDemo.tsx` |
| Coordinación | «Este servicio no es de emergencia», si hay servicio y horario | `AvisoHorario.tsx` |
| Coordinación | Contador de minutos, intento, Atendida y Descartada con nota | `PendientesCoordinacion.tsx`, `DetalleCoordinacion.tsx` |
| Panel de demo | Hora de demo, reloj, cambio de usuario, reinicio, estado del servidor | `Encabezado.tsx`, `PanelDemo.tsx` |
| Panel de demo | Bitácora (alertas, pláticas sin texto, técnicos) | `BitacoraDemo.tsx` |
| Panel de demo | Enlaces de activación y «Generar propuesta de ficha» (deshabilitado) | `EnlacesDemo.tsx`, `PanelDemo.tsx` |

No se encontró ningún elemento de docs/02 §2 que falte en pantalla.

## 6. Pendientes para el equipo o el docente

- **A-3**: decidir si el texto auxiliar de las vistas generales sube de 16 a 18 pt.
- Validar con especialistas los textos de crisis marcados 🔎 (L-1, L-2, L-3, L-5) y los de P09 (guía de Coordinación en
  R4 inminente, explicación de «Pendiente» en R4 inminente).
- De P09, siguen abiertos: plazos de Coordinación fuera de horario (hoy no se pausan), mostrar el horario a la persona
  y al familiar, motivos de la bitácora con identificadores (`F-ANA`), cronometrar el Escenario 2 con una persona y el
  hallazgo 4.

## Cómo se reproduce

```bash
docker compose run --rm api pytest -q                      # API, incluidos los escenarios 1 a 10
cd app && npx jest && npx tsc --noEmit && cd ..            # app
python3 tools/check_lenguaje.py app/src data/seed/conversacion_guion.json
./e2e/correr.sh                                            # en pantalla: escenarios 1 a 5 y accesibilidad
```

# Plantilla · Corrección de un error

```
Encontré un error. No lo arregles todavía.

Síntoma: <qué ves; copia el mensaje de error completo>
Dónde: <pantalla / endpoint / prueba>
Pasos para reproducir:
1. Reiniciar datos de demo
2. …
Esperado (según docs/<archivo> §<sección>): <qué debería pasar>
Obtenido: <qué pasa>

1. Reprodúcelo (si es posible con una prueba que falle).
2. Dime la causa raíz en 3–5 líneas y qué archivos tocarías.
3. Espera mi OK. Luego corrige, deja la prueba en verde y corre la suite completa.
```

# Plantilla · Cambio de requisito

```
Cambio de requisito: <describe el cambio y quién lo pidió (docente/equipo)>.

1. Actualiza primero el documento fuente en docs/ (dime qué sección cambias).
2. Lista el impacto: modelos, reglas, endpoints, pantallas, pruebas, textos.
3. Espera mi OK y luego implementa, con pruebas.
4. Registra el cambio en docs/BITACORA.md como "Cambio de requisito".
```

# Plantilla · Pedir una pantalla a partir de una imagen

```
Convierte la imagen <ruta> en la pantalla <nombre> en app/src/screens/<Nombre>.tsx.
Respeta: tema de src/theme, textos en src/copy/es-MX.ts, componentes existentes, accesibilidad de CLAUDE.md §3.9.
Antes de codificar, lista cada elemento visible de la imagen y, para cada uno, di si
(a) se conserva, (b) se corrige según docs/04 o (c) se elimina por no tener dato en docs/02.
Espera mi OK.
```

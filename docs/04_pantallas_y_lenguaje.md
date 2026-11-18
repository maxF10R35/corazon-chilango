# 04 · Pantallas, textos y lenguaje

Capturas de referencia en `docs/referencias/Pantallas App/`. Se conserva la identidad visual
(verde azulado, naranja para acciones, rojo solo para SOS, tarjetas con borde grueso y sombra sólida),
pero se corrigen contenido y lenguaje.

## 1. Correcciones obligatorias (retroalimentación docente)

| Dónde | Hoy | Debe quedar |
|-------|-----|-------------|
| Dashboard / vista familiar | "Semáforo de Bienestar", "Bajo Riesgo", "Ansiedad / Soledad", "apatía" | Señales descriptivas con confianza + leyenda fija |
| Dashboard / vista familiar | "85% de positividad", escala 1–10, "8.2/10", "biomarcadores de voz" | "Señales de X en N de 7 días · confianza media" |
| Vista familiar | "Estado general: estable… ánimo positivo", "Óptimo" | "Esta semana predominaron señales de tranquilidad (confianza media)" |
| Login | `+34 600 000 000` | `+52 55 0000 0000` |
| Términos | "Noviembre de 2024", "112 / 911" | 2026, solo 911 |
| Alertas | "Resuelto", "En observación", "Alerta Atendida" sin responsable | Estados válidos + responsable + tiempo restante |
| SOS | Ambiguo | "SOS · Llame al 911 desde su teléfono. Corazón Chilango no monitorea esta llamada." |
| Términos | Una casilla "He leído y acepto" | Pantalla de permisos con un interruptor por tipo |
| Términos | "cifrado de extremo a extremo", "ningún tercero" | Declarar proveedor externo de voz y qué recibe (ID seudónimo, sin nombre) |
| Términos | Geolocalización y llamada de confirmación | Alerta prioritaria al familiar; sin ubicación salvo permiso |

## 2. Hallazgos adicionales del asesor (recomendado corregir)

Elementos que **muestran datos que el sistema no recolecta** o contradicen el diseño ético:

| Elemento | Problema | Propuesta |
|----------|----------|-----------|
| "Telemetría activa", "Monitoreando a", "Cuidado 24/7" | Lenguaje de vigilancia; promete atención continua | "Última conversación: hace 20 min" |
| "En casa" + ícono de ubicación | La ubicación no se guarda | Quitar |
| "Ciclo de sueño profundo +35 min", "Adherencia 92%" | Datos que no existen en el diccionario | Quitar; medicamentos como "Tomas confirmadas: 2 de 3 hoy" |
| "Tono de voz: cálido", "prosodia de voz" | No se guarda audio ni se analiza prosodia | Quitar |
| "Objetivo semanal 82% · 14 de 17 check-ins" | Premia el uso → contradice la mitigación del efecto ELIZA | Quitar o cambiar a "Sesiones registradas: 5 de 7" sin meta |
| "Enviar fotos al marco inteligente" | Fuera de alcance | Quitar |
| Foto realista de la persona | Parece persona real | Avatar con iniciales |
| "¿Qué deseas hacer hoy?" | Tuteo | Trato de usted: "¿Qué desea hacer hoy?" |
| "Recomiendo una videollamada hoy antes de las 18:00" | Recomendación con tono de instrucción de IA | "Podría ser buen momento para llamarle" |
| Nombre "AdultCare" | El proyecto ahora se llama "Corazón Chilango" | Constante `APP_NAME` |

## 3. Pantallas del prototipo

Perfil **Persona mayor** (modo fácil: letra grande, botones grandes, voz):
1. **Inicio de sesión** — teléfono +52, "Entrar", "Escuchar ayuda por voz". (Autenticación simulada: lista de usuarios ficticios.)
2. **Selección de perfil** — Soy persona mayor / Soy familiar o cuidador / Coordinación del piloto.
3. **Permisos** (primer uso y Ajustes) — interruptor por tipo: compartir con familiar, recordatorios de medicamentos,
   ubicación aproximada (desactivado por defecto), aviso a Coordinación si nadie responde. Explicación en lenguaje simple + "Escuchar".
4. **A · Operación** — "¡Hola, Carmen!", botón "Toca y habla", estado (Lista para escucharle / Escuchando / Pensando),
   chips de permisos activos, próximo recordatorio, "Dejar de compartir", SOS.
5. **Conversación** — burbujas, frases sugeridas (guion), lectura en voz alta, botón "Terminar plática".
   Al terminar: "Guardé solo cómo se sintió hoy, no lo que dijo."
6. **Ajustes** — permisos, mis familiares y solicitudes, pausa/viaje, "Mis señales" con "No era así", borrar historial.

Perfil **Familiar**:
7. **B · Seguimiento** — lista de alertas: fecha, motivo en lenguaje simple, estado (texto + ícono), responsable,
   "vence en 18 h"; detalle con Llamé / Visité / Descarté + nota; aviso de alterno notificado.
8. **C · Decisión** — tendencia semanal descriptiva (barras por día con etiqueta y confianza, sin puntajes),
   leyenda fija, "Sesiones registradas: 5 de 7", "Alertas pendientes: 1", botones "Llamar" y "Solicitar apoyo humano".

Perfil **Coordinación**:
9. **Pendientes de seguimiento humano** — lista, detalle, registrar intento/contacto, cerrar con motivo.

**Panel de demo** (solo en desarrollo, acceso discreto): reloj simulado (+1 h, +24 h, +3 días), reiniciar datos,
bitácora de eventos, cambiar de usuario.

## 4. Textos fijos (van en `app/src/copy/es-MX.ts`)

- Leyenda: **"Resultado experimental. No es un diagnóstico."**
- SOS: **"Llame al 911 desde su teléfono. Corazón Chilango no monitorea esta llamada."**
- Cierre de sesión: "Guardé solo cómo se sintió hoy, no lo que me contó."
- Sin consentimiento: "Hoy solo vamos a platicar; no guardaré nada. Si quiere, puede volver a activar sus permisos."
- Apoyo (R4): "Gracias por contármelo. Lo que siente importa. Ya le avisé a {familiar}. Si necesita hablar con alguien
  ahora, la Línea de la Vida atiende gratis las 24 horas: 800 911 2000. Si está en peligro, llame al 911.
  Esta app no es un servicio de emergencias."
- Inconcluso: "Señal inconclusa (confianza baja)".

## 5. Lenguaje prohibido

La lista mantenida está en `tools/lenguaje_prohibido.json` y se revisa con `python tools/check_lenguaje.py app/src`.
Errores (bloquean): semáforo, bajo/alto riesgo, ansiedad, apatía, positividad, biomarcador, escala 1–10, "/10",
óptimo, diagnóstico (fuera de la leyenda), depresión, +34, 112, 2024, resuelto, en observación, telemetría,
cifrado de extremo a extremo, ningún tercero, 24/7.
Advertencias (revisar): estable, monitoreo, riesgo, porcentajes junto a emociones.

## 6. Accesibilidad
- Texto base ≥ 18 pt (persona mayor ≥ 20 pt), botones ≥ 56 dp, contraste AA.
- Estados con texto + ícono; nunca solo color (daltonismo).
- Modo alto contraste y botón "Escuchar" en pantallas con texto largo.
- `accessibilityLabel` en todos los botones.

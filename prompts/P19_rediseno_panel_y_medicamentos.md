# P19 · Rediseño, panel del familiar, preguntas de crisis graduales y medicamentos

```
Fase 19. Lee CLAUDE.md, docs/01 §7, docs/02, docs/03, docs/04 §3–§6, docs/08 §4 y DECISIONES_PENDIENTES (#37, #39,
#40). Antes de codificar presenta un plan corto y espera aprobación.

Meta: que la app se vea como quedaría y que el familiar tenga un panel útil, sin tocar lo que protege a la persona.

A. Documentos y bocetos (sin código): este prompt, docs/02, 03, 04 y 08, backlog y decisiones.
B. Preguntas graduales (#37): cuando la plática se sensibiliza fuera de crisis, Cochi pregunta en tres pasos en vez de
   ir directo a la pregunta sobre ideas de muerte. El léxico de crisis no cambia. Frases en conversacion_guion.json,
   de usted; evaluador 33/33 y casos nuevos de la secuencia.
C. API: MIS de señales por día y continuidad por semana (2 o 4 semanas), eventos de la persona (sin texto de
   pláticas) y medicamentos (alta, cambio, retiro, propuesta del familiar con confirmación de la persona). Migración
   mínima al arrancar para las columnas nuevas. Permisos y pruebas por cada caso.
D. Persona mayor más simple: «Platicar» con el saludo, «Toque y hable», el próximo recordatorio y SOS; permisos y
   «Dejar de compartir» pasan a Ajustes. «Mis medicamentos» en Ajustes. Aviso local a la hora de cada medicamento
   en el teléfono (expo-notifications).
E. Familiar más moderno (más ligero, misma identidad, 56 dp y 16 pt): «Resumen» pasa a «Panel» con al menos 3
   gráficas interactivas y «Eventos de {nombre}»; proponer un medicamento.
F. Pruebas en pantalla, accesibilidad y capturas; APK nuevo y prueba en el teléfono.
G. Cierre con /revisar-lenguaje, /verificar-privacidad y /cerrar-fase.
```

**Cómo verifico**: la plática sensibilizada pregunta en tres pasos y una frase de crisis sigue yendo al protocolo en
el mismo turno; el panel muestra 3 gráficas que se tocan y tienen su versión en texto, con la leyenda fija; los
eventos no llevan texto de pláticas; un familiar propone un medicamento y solo queda activo cuando la persona lo
confirma; el aviso del medicamento suena en el APK; el evaluador sigue en 33/33.

## Decisiones del equipo (27/11), antes del plan

- **Preguntas graduales (#37)**, provisionales hasta validarlas con especialistas (#1, #2):
  1. Primer turno sensible: «¿Se ha sentido mal estos días? ¿Más de ánimo o del cuerpo?»
  2. Segundo: «Ya veo. Cuénteme más, ¿qué ha sentido?»
  3. Tercero: la pregunta directa de hoy, una vez por plática.
  Si en cualquier turno el léxico detecta crisis, va al protocolo como hoy. Se quitan «¿Aviso a un familiar?» (regla
  5c: Cochi no ofrece avisar) y «¿Necesita atención?» (puede sonar a que la app atiende).
- **Platicar** se queda con el saludo, «Toque y hable» más grande, el próximo recordatorio y SOS; los permisos y
  «Dejar de compartir» pasan a Ajustes (dejar de compartir también se pide por voz, `docs/01` §7).
- **Panel del familiar**: «Resumen» pasa a «Panel», con las gráficas y el acceso a «Eventos de {nombre}».
- **Gráficas**: señales por día; días con plática por semana; comparación con su semana habitual; y la plática le
  ayudó. Periodo de 2 o 4 semanas. Componentes propios, sin librerías nuevas. Cada una con su versión en texto.
- **Estilo del familiar**: más ligero, sin perder la identidad; la letra mínima de 16 pt y los objetivos de 56 dp se
  quedan.
- **Medicamentos** (se suma a P19): alta por la persona, o propuesta del familiar principal con el permiso
  `medicamentos` que la persona confirma (regla 5c); aviso a la hora de la toma.
- **El APK nuevo** se compila al final de P19.

## Bocetos (paso A)

Persona mayor · Platicar (más simple):

```
┌──────────────────────────────────┐
│ Corazón Chilango        [◐] [SOS] │
├──────────────────────────────────┤
│          ¡Hola, Carmen!           │
│       ¿Qué desea hacer hoy?       │
│                                   │
│  ┌─────────────────────────────┐  │
│  │                             │  │
│  │      🎤   Toque y hable      │  │  ← más alto
│  │                             │  │
│  └─────────────────────────────┘  │
│                                   │
│  Próximo recordatorio             │
│  19:30 · Calcio                   │
│  [ ✓ Ya me la tomé ]              │
├──────────────────────────────────┤
│  Platicar · Mi familia · Ajustes  │
└──────────────────────────────────┘
```

Persona mayor · Ajustes → Mis medicamentos:

```
Mis medicamentos
  08:00 · Losartán            [Cambiar hora] [Quitar]
  19:30 · Calcio              [Cambiar hora] [Quitar]
┌ Ana propone: Metformina a las 14:00 ┐
│ ¿Lo agrego a sus recordatorios?     │
│ [ Sí, agregarlo ]  [ No ]           │
└─────────────────────────────────────┘
[ + Agregar un medicamento ]   → nombre y hora (sin dosis)
```

Familiar · Panel:

```
Alertas · Panel · Contactos · Cuenta
ⓘ Resultado experimental. No es un diagnóstico.
Doña Carmen · última plática: lun 23        [Llamar]
[ 2 semanas | 4 semanas ]
Señales por día                         (toque un día)
  ma  mi  ju  vi  sá  do  lu
  🌿  🙂  ⛰   ?   —   🌿  🌿
  Señales de tranquilidad en 3 de 7 días · confianza media
Días con plática por semana
  esta semana  ██████░  6 de 7
  anterior     ████░░░  4 de 7
Comparado con su semana habitual        (desde 14 días)
  Tranquilidad  esta ███   habitual ██
  Soledad       esta █     habitual ██
La plática le ayudó en 2 de 3 pláticas que empezaron difíciles
[ Eventos de Carmen  → ]
Alertas pendientes: 1            [Solicitar apoyo humano]
Medicamentos hoy: 1 de 2 confirmados   [Proponer un medicamento]
```

Familiar · Eventos de Carmen:

```
[ 2 semanas | 4 semanas ]   Todo · Pláticas · Alertas · Permisos · Medicamentos
lun 23 nov
  🌿 09:12  Platicó · señal de tranquilidad
  ✓  19:31  Confirmó su Calcio
dom 22 nov
  🔔 18:00  Alerta «Varias pláticas con soledad o tristeza» · la atendió Ana (llamó)
sáb 21 nov
  —         Sin plática
```

Los eventos nunca llevan lo que se platicó: solo fecha, tipo y datos que ya ve el familiar principal.

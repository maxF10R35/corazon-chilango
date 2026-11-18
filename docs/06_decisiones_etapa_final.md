# 06 · Respuestas escritas y "Decisiones de la etapa final" (BORRADOR para el equipo)

> Borrador del asesor para que el equipo lo revise, ajuste y redacte con su voz. Lo marcado con 🔎 requiere
> verificación o validación con el docente/especialistas antes de entregar.

## A. Seguimiento humano: quién es

**Rol**: Coordinación de seguimiento del piloto (Coyoacán). En el piloto lo ejerce una persona designada del equipo
o de una organización aliada de la alcaldía, con capacitación básica en primeros auxilios psicológicos 🔎.
- **Cuándo entra**: solo cuando nadie de la jerarquía de familiares respondió dentro de su plazo (o todos marcaron
  "No puedo atender") y la persona mayor dio el consentimiento `escalamiento_coordinacion`.
- **Qué ve**: ID seudónimo, nombre de pila, teléfono (solo a partir de ese momento), nivel y regla que generó la
  alerta (en lenguaje simple), fechas e intentos previos. **No ve** tendencia, etiquetas emocionales, historial ni
  transcripciones (no existen).
- **Qué hace**: llama a la persona mayor y/o a sus contactos, registra cada intento, deriva a servicios
  (Línea de la Vida, servicios de la alcaldía) y cierra la alerta con motivo.
- **Qué queda registrado**: cada intento y el cierre con fecha, hora, quién y motivo. Bitácora no borrable.
- **Plazos**: horario de cobertura definido (p. ej. lunes a sábado 9:00–19:00 🔎). Con dos familiares en la
  jerarquía, su tolerancia es de 30 min en nivel 3, 4 h en nivel 2 y 22 h en nivel 1 (`01` §6). Fuera de horario la alerta queda visible y el sistema **no promete emergencia**.
- **Sin consentimiento de escalamiento**: la alerta queda como "Pendiente de seguimiento humano" visible para la
  persona y sus familiares, sin asignarse, y se registra el motivo.

## B. Preguntas escritas

**1. ¿Por qué un clasificador experimental es aceptable para tendencias, pero no para "dice algo que preocupa"?
¿Qué salvaguarda proponen?**
Para tendencias, un error aislado se diluye: una señal suelta nunca genera alerta, se requieren 3 de los últimos 5 días con
plática con confianza media o alta, el resultado se muestra como "señal" con confianza y la decisión la toma una persona. El costo
de equivocarse es bajo y reversible (el familiar descarta, la persona marca "No era así").
En cambio, en una expresión de daño un solo falso negativo puede ser irreversible y no hay "tendencia" que lo corrija.
Salvaguardas:
1. La regla R4 no usa el clasificador: usa un **léxico determinista de alta sensibilidad** validado por especialistas
   que se evalúa en **cada turno** antes de clasificar; preferimos falsos positivos.
2. El asistente **siempre** responde con apoyo, ofrece la Línea de la Vida (800 911 2000) y recuerda el 911, aunque la
   coincidencia sea dudosa.
3. Las sesiones con señales de tristeza + confianza baja ("inconcluso") se revisan por muestreo semanal por
   Coordinación 🔎 (sin texto: solo se ve que hubo varias señales inconclusas seguidas).
4. Conjunto de evaluación ("golden set") con frases escritas por especialistas; meta de sensibilidad cercana al 100 %
   en R4 antes de cada cambio del léxico, medida por subgrupos (región, edad).
5. R1 (lo pide ella) permite que la propia persona dispare el aviso sin depender de ninguna inferencia.

**2. ¿Qué pasa con el historial si la persona mayor fallece?**
Propuesta: al registrarse, la persona elige (y puede cambiar) qué pasa con su historial: **borrarlo** (opción por
defecto) o **entregar un resumen** de su tendencia a un familiar designado. Al recibir notificación verificada de la
baja 🔎 (documento oficial), la cuenta se da de baja: alertas abiertas → "Cerrada por revocación" con motivo "baja de
la cuenta"; los datos de señales se eliminan en 30 días 🔎 o se entrega el resumen elegido; se conserva 12 meses solo
la bitácora mínima (fechas, estados, quién cerró) para trazabilidad, sin contenido emocional. Lo conserva el
responsable del tratamiento (el proyecto). Revisar con la ley de protección de datos vigente 🔎.

**3. Dos familiares piden acceso y la persona solo autorizó a uno.**
El autorizado ve tendencia semanal y alertas de las que es responsable. El otro ve únicamente "Tu solicitud está
pendiente" y nada de la persona. La solicitud queda registrada en el CRM (evento con fecha) y aparece en Ajustes de la
persona mayor para aprobar o rechazar; su decisión también se registra. (Demostrado en el Escenario 5.)

## C. Decisiones de la etapa final

**1. Metodología: prototipado evolutivo con iteraciones cortas tipo Scrum ligero.**
La incertidumbre de requisitos es alta (umbrales, plazos y rol de Coordinación están "por validar", la retroalimentación
cambia pantallas y reglas). Cascada exigiría requisitos estables; RAD prioriza velocidad sobre validación ética.
Iteraciones de 1 semana, cada una termina con algo demostrable y revisado contra el diseño.

**2. Infraestructura (dónde correría cada componente)**
| Componente | Prototipo | Producción propuesta | Tipo | Justificación |
|------------|-----------|----------------------|------|---------------|
| App | Teléfono / navegador | Tiendas de apps | — (cliente) | Corre en el dispositivo de la persona |
| TPS + CRM + MIS (API) | Local | Nube, contenedor gestionado | PaaS | Bajo costo operativo, escala con el piloto, sin administrar servidores |
| Base de datos | SQLite local | PostgreSQL gestionado, región con cifrado en reposo 🔎 | PaaS | Datos relacionales (vínculos, consentimientos, bitácora); control y auditoría |
| Servicio de voz y lenguaje | Simulado | Proveedor externo con retención cero contractual 🔎 | SaaS | Calidad de voz en español sin entrenar modelos; a mediano plazo evaluar modelo abierto alojado en México por privacidad |
| Notificaciones | Simuladas en pantalla | Servicio push | SaaS | |

**3. Implementación: piloto.** El piloto en Coyoacán con datos ficticios ya es una decisión de este tipo: se prueba en
un entorno acotado antes de exponerse a personas reales. Después, **por fases** (más familias reales supervisadas,
luego otras alcaldías). Big bang se descarta por el riesgo ético; arranque paralelo no aplica porque hoy no existe un
sistema previo (la alternativa actual es la llamada telefónica de la familia).

**4. Si tuviéramos más datos: modelo de clasificación de prioridad de seguimiento** (no de diagnóstico).
Entradas: secuencia de señales con confianza, continuidad de uso, alertas previas y su resultado (atendida/descartada),
tiempos de respuesta del familiar, correcciones "No era así". Salida: probabilidad de que una alerta termine
"Atendida" vs "Descartada", para reducir la fatiga de alertas. Siempre con validación humana y medición por subgrupos.

## D. Recordatorios de entrega
- Declarar uso de IA (ver `docs/BITACORA.md`, sección "Uso de IA").
- Citar fuentes, incluida la verificación de vigencia de la Línea de la Vida: 800 911 2000, servicio nacional gratuito
  24 h operado por CONASAMA (Secretaría de Salud), verificado en noviembre de 2026 🔎 (citar la fuente oficial gob.mx).
- Opcional a considerar: Línea Plateada del Consejo Ciudadano CDMX para personas de 60+ (55 5533 5533) 🔎.

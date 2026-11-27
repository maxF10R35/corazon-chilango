# 06 · Respuestas escritas y "Decisiones de la etapa final"

> Empezó como borrador del asesor (18/11). Las secciones B y C se actualizaron el 26/11/2026 con las decisiones del
> equipo y el estado del prototipo (P17), y son la fuente del documento de entrega «Respuestas y decisiones de la
> etapa final» (`entregas/`, fuera de git). Lo marcado con 🔎 requiere verificación con el docente, especialistas o
> asesoría legal antes de usar datos reales.

## A. Seguimiento humano: quién es

**Rol**: Coordinación de seguimiento del piloto (Coyoacán). En el piloto lo ejerce una persona designada del equipo
o de una organización aliada de la alcaldía, con capacitación básica en primeros auxilios psicológicos 🔎.
- **Cuándo entra**: cuando nadie de la jerarquía de familiares respondió dentro de su plazo (o todos marcaron
  "No puedo atender") y la persona mayor dio el consentimiento `escalamiento_coordinacion`; **desde el primer
  minuto en R4 inminente** (nivel 4: plan o medio a la mano), en paralelo con los familiares; y directo en crisis
  (nivel 3 o 4) cuando la persona no tiene familiares registrados.
- **Último recurso (v2)**: en R4 inminente, si nadie confirma contacto en 15 min 🔎, Coordinación llama al 911 con el
  domicilio de emergencia que la persona autorizó en su configuración inicial. La app **no** marca sola al 911
  (los sistemas operativos no lo permiten a apps comunes y la app no guarda ubicación).
- **Qué ve**: ID seudónimo, nombre de pila, teléfono (solo a partir de ese momento), nivel y regla que generó la
  alerta (en lenguaje simple), fechas e intentos previos. **No ve** tendencia, etiquetas emocionales, historial ni
  transcripciones (no existen).
- **Qué hace**: llama a la persona mayor y/o a sus contactos, registra cada intento, deriva a servicios
  (Línea de la Vida, servicios de la alcaldía) y cierra la alerta con motivo.
- **Qué queda registrado**: cada intento y el cierre con fecha, hora, quién y motivo. Bitácora no borrable.
- **Plazos**: horario de cobertura (decisión del equipo en P09): **lunes a viernes de 9:00 a 18:00, sábados de
  10:00 a 15:00; domingo sin servicio**. Con dos familiares en la jerarquía, su tolerancia es de 30 min en nivel 3,
  4 h en nivel 2 y 22 h en nivel 1; en nivel 4 es responsable desde el inicio con 15 min (`01` §6). Fuera de horario
  la alerta queda visible, Coordinación ve cuándo vuelve a haber servicio, los plazos **no** se pausan y el sistema
  **no promete emergencia** ("Este servicio no es de emergencia").
- **Sin consentimiento de escalamiento**: la alerta queda como "Pendiente de seguimiento humano" visible para la
  persona y sus familiares, sin asignarse, y se registra el motivo.

## B. Preguntas escritas

**1. ¿Por qué un clasificador experimental es aceptable para tendencias, pero no para "dice algo que preocupa"?
¿Qué salvaguarda proponen?**

Porque el costo de equivocarse es distinto. En una tendencia, un error aislado se diluye: la señal del día es la más
frecuente, R2 pide 3 de los últimos 5 días con plática y confianza media o alta, la confianza baja se muestra como
"inconcluso" y no cuenta, la persona puede marcar "No era así" y el familiar descarta con motivo. En una expresión de
daño, un solo falso negativo puede ser irreversible y no hay tendencia que lo corrija. Por eso R4 no depende del
clasificador.

Salvaguardas **construidas**:
1. Léxico determinista en dos niveles (alta, nivel 3; inminente, nivel 4) en cada turno, antes de clasificar, también
   después de transcribir la voz. Prefiere falsos positivos y tiene exclusiones ("me muero de risa").
2. Sensibilización: "nadie me necesita" o la percepción de carga activan los patrones sensibles el resto de la
   plática y la pregunta directa sobre ideas de muerte, una vez por plática y sin crear alerta.
3. Con IA: la "posible crisis" de Haiku y la marca `[CRISIS]` de Cochi sensibilizan; si la plática ya estaba
   sensibilizada, una nueva sospecha sube a `alta` (decisión C, 26/11, #36). La IA nunca baja un nivel.
4. Una retractación no cancela el aviso; solo una persona cierra la alerta.
5. R2 y R3 como red (racha de tristeza o soledad, días sin platicar) y R1 (la persona pide el aviso). El botón de
   crisis y el SOS siempre están visibles; el aviso R4 sale con `aviso_en_crisis` aunque se haya revocado lo demás.

**Medido** (26/11): 33 de 33 casos del evaluador con el nivel esperado (11 de 11 crisis, 0 falsas alarmas en 22
frases tranquilas), también después de la voz (Kokoro + Whisper). Hueco: el léxico no reconoció 0 de 8 frases
indirectas nuevas; la sospecha de la IA sí, pero sola daba 6 falsas alarmas en 44 turnos tranquilos (por eso solo
cuenta en una plática sensibilizada).

Salvaguardas **propuestas** para el piloto 🔎:
1. Ampliar el léxico con especialistas, con un conjunto reservado; meta de 100 % en inminente antes de cada cambio (#1).
2. Revisión semanal por Coordinación de rachas de señales inconclusas o de tristeza, sin texto (no existe).
3. Revisión humana de respuestas de Cochi con IA (#29) y medición por subgrupos (edad, forma de hablar, voz o escrito).

**2. ¿Qué pasa con el historial si la persona mayor fallece? ¿Quién lo conserva y por cuánto tiempo?**

Decisión del equipo (26/11), todavía no construida (P20):
- **Lo decide la persona en vida**: en la configuración inicial elige si su historial se **borra** (opción por
  omisión) o si se entrega un **resumen** de su tendencia a un familiar que ella designa; puede cambiarlo en Ajustes.
- **«Resumen por fallecimiento»** en la interfaz del familiar autorizado: se habilita solo **después de 7 días sin
  platicar** (la R3 ya avisó al tercer día), y no se habilita mientras esté activa «Pausa / estoy de viaje».
- **Verificación**: el familiar presenta el acta de defunción y Coordinación la verifica. No se guarda copia del
  acta: solo quién la verificó y cuándo. Sin verificación no cambia nada.
- Con la verificación, la cuenta se da de baja: alertas abiertas → `Cerrada por revocación` con motivo "baja de la
  cuenta". Si eligió el resumen, se entrega al familiar designado: la señal de cada semana y la continuidad, nunca
  texto (no existe). Si eligió borrar, la familia recibe un aviso de que ella lo eligió.
- Los tres puntos anteriores (pausa, verificación sin copia y contenido del resumen) los confirmó el equipo el 26/11.
- **Plazos** 🔎: señales, ficha, medicamentos y datos de contacto se borran a los 30 días de la verificación; la
  bitácora mínima (alertas, eventos, quién cerró, historial de consentimientos), sin contenido emocional, se conserva
  12 meses para trazabilidad.
- **Quién lo conserva**: el responsable del tratamiento (el proyecto, o quien opere el piloto con la alcaldía) hasta
  borrarlo; el resumen, el familiar que lo recibe.
- **Marco legal** 🔎: las señales emocionales son datos sensibles. La Ley Federal de Protección de Datos Personales
  en Posesión de los Particulares (DOF 20/03/2025) pide consentimiento expreso y por escrito; si opera la alcaldía,
  aplica la ley general para sujetos obligados. Revisar plazos con asesoría legal.

**3. Dos familiares piden acceso y la persona solo autorizó a uno.**
El autorizado (Ana, principal) ve el resumen semanal con la leyenda, la línea base y las alertas de las que es
responsable. El otro (Roberto) ve únicamente "Su solicitud está pendiente" y nada de la persona; si pide datos, la API
responde "no autorizado". Queda registrado en el CRM: su vínculo con estado `solicitud_pendiente` y fecha, y un
`EventoTecnico` `solicitud_acceso` con fecha. La persona la ve en Mi familia y decide: aprobar lo deja `autorizado` al
final de la jerarquía (solo ve las alertas que le lleguen); rechazar lo deja `revocado`; la decisión cambia el estado
y la fecha del vínculo. (Escenario 5 y caso 1 de `docs/03`, con prueba automática.)

## C. Decisiones de la etapa final

**1. Metodología: prototipado evolutivo con iteraciones cortas tipo Scrum.**
La incertidumbre de requisitos es alta: umbrales y plazos por validar con especialistas, la retroalimentación cambió
pantallas y reglas, y la voz y la IA se agregaron después de probarlas en un teléfono. Los requisitos cambiaron al
menos cinco veces en nueve días (niveles y jerarquía 18/11, paquete v2 19/11, IA y voz 24 y 25/11, decisión C y APK
26/11). Cascada exige requisitos estables; RAD prioriza velocidad sobre validación, y en un tema de crisis pesa más la
validación. De Scrum se tomó el backlog (`docs/07`), el criterio de terminado, la revisión del equipo al cerrar cada
fase y la bitácora, sin sprints largos ni roles formales. Evidencia: 18 fases (P00 a P17) del 18 al 26/11, cada una
con plan aprobado, pruebas y cierre en `docs/BITACORA.md`.

**2. Infraestructura (dónde correría cada componente)**

| Componente | Prototipo (hoy) | Piloto con personas | Tipo | Justificación (costo · privacidad · control) |
|------------|-----------------|---------------------|------|----------------------------------------------|
| App | APK Android y navegador, red local | Google Play (iPhone después) | Cliente | Corre en el teléfono; US$25 una vez por la cuenta de Google Play; solo guarda la dirección del servidor |
| TPS (API) | Contenedor en la computadora del equipo | Contenedor gestionado en una región de México | PaaS | Sin administrar servidores; escala con el piloto. TPS, CRM y MIS son módulos de la misma API |
| CRM (API) | La misma API | El mismo contenedor | PaaS | Separarlo no aporta en un piloto y duplicaría el costo |
| Base de datos | SQLite | PostgreSQL gestionado, cifrado en reposo, respaldos 🔎 | PaaS | Relacional con bitácora que no se borra; el proveedor cifra y respalda |
| Servicio de voz (Whisper y Kokoro) | Contenedor con la GPU de la laptop | Local con esa GPU al inicio; después, máquina con GPU en la nube 🔎 | Local → IaaS | Decisión de privacidad, no de precio: la voz no sale a otra empresa; controlamos modelo, memoria y registros |
| IA para conversar (Claude) | API, apagada por omisión | Solo con contrato de cero retención 🔎 | SaaS | Calidad en español sin entrenar modelos; costo por uso; texto con fichas |
| Correo y avisos | Simulados | Servicio de correo y push | SaaS | Sin contenido de la plática |

AWS, Google Cloud y Azure operan regiones en Querétaro; falta confirmar GPU y precios ahí (#32).

Costos de referencia (precios por hora consultados el 24/11 en comparadores, por confirmar 🔎; detalle en `docs/08` §8):
GPU T4 16 GB ≈ US$384 al mes (24 h) o ≈ US$237 (7:00 a 22:00); L4 24 GB ≈ US$516 o ≈ US$318; RunPod RTX A4000 ≈
US$124 a 183. Voz a texto por API de otra empresa ≈ US$2 al mes (comparación). Claude medido el 26/11: US$0.037 por
14 turnos ≈ US$0.0026 por turno; con 50 personas, una plática diaria de 8 turnos ≈ US$32 al mes. API y base gestionadas:
sin cotizar.

**3. Implementación: piloto, y después por fases.** El piloto en Coyoacán con datos ficticios ya es esta decisión:
un lugar y un grupo acotados antes de exponer a personas reales. Después, por fases (piloto supervisado con pocas
familias → más familias de Coyoacán → otras alcaldías), cada una con su criterio (léxico validado y aviso de
privacidad; plazos ajustados con alertas atendidas contra descartadas; resultados por subgrupos). Big bang se
descarta porque expone a muchas personas a un léxico sin validar; el arranque paralelo no aplica porque no hay un
sistema anterior (en la práctica, la familia sigue llamando como siempre).

**4. Si tuviéramos más datos: clasificación de la prioridad de seguimiento de cada alerta** (no de diagnóstico),
para optimizar el seguimiento. Salida: probabilidad de que la alerta termine `Atendida` y no `Descartada`, para
ordenar los pendientes de Coordinación y sugerir a quién de la familia avisar primero (menos fatiga de alertas).
Entradas: regla, nivel, día y hora; señales de los últimos días con su confianza (sin texto); cambio frente a la
línea base; continuidad; correcciones "No era así"; cómo cerraron sus alertas anteriores (la etiqueta que aprende,
registrada por una persona); tiempos de respuesta y "No puedo atender" de cada contacto. Límites: nunca se aplica a
R4; ordena pero no suprime ni baja niveles; se entrena con meses de piloto y se mide por subgrupos antes de usarse.

## D. Recordatorios de entrega
- Declarar uso de IA: `docs/USO_DE_IA.md` (consolidada de `docs/BITACORA.md`; completar lo marcado [Completar: …]).
- Citar fuentes, incluida la verificación de vigencia de la Línea de la Vida: 800 911 2000, servicio nacional gratuito
  24 h operado por CONASAMA (Secretaría de Salud), verificado en noviembre de 2026 🔎 (citar la fuente oficial gob.mx).
- Opcional a considerar: Línea Plateada del Consejo Ciudadano CDMX para personas de 60+ (55 5533 5533) 🔎.

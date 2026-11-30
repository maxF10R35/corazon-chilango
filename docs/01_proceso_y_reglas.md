# 01 · Proceso, reglas de alerta, estados y plazos

Basado en "AdultCare_Avance2" (secciones 2 y 6), en la retroalimentación docente, en las decisiones del equipo
del 2026-11-18 (niveles de alerta y jerarquía) y en el paquete v2 del 2026-11-19 (ejercicios con Cochi), integrado
con las decisiones del equipo de ese día (ver `CAMBIOS_v2.md` §Integración y `BITACORA.md`).
Los valores marcados con ⚙ viven en `data/seed/config_reglas.json` para poder ajustarlos sin tocar código.

## 1. Proceso de inicio a cierre

| # | Paso | Qué pasa | Sistema | Registro |
|---|------|----------|---------|----------|
| 1 | Entrada | La persona abre la app y platica con Cochi (o escribe / toca una frase). Cada plática es una sesión | App | — |
| 2 | Decisión A | ¿Consentimiento `compartir_familiar` vigente? | CRM | Si no: evento técnico mínimo (fecha, motivo) |
| 3 | Registro (cada turno) | Texto temporal → capa determinista de crisis (R4: ninguno / alta / inminente) → intención de aviso (R1) → clasificador experimental (señal + confianza + subseñales + temas + intención + versión) — ver `08` §2 | API (memoria) | Nada persistido aún |
| 4 | Validación (al terminar la plática) | Se calcula la etiqueta de la sesión (§2); se conserva solo lo permitido y el texto se descarta | TPS | Sesión: fecha, duración, consentimiento aplicado, etiqueta, confianza, subseñales, señal de apertura y de cierre, `hubo_malestar_fisico`, versión, `experimental=true`, regla de alerta |
| 5 | Decisión B | ¿Se cumple alguna regla R1–R5? R1 y R4 se evalúan en el turno; R2 al cerrar la plática; R3 con el reloj; R5 cuando la persona confirma | TPS/MIS | Alerta `Nueva` → `Notificada`, o la alerta abierta sube de nivel (§3) |
| 6 | Seguimiento | La persona responsable revisa y registra: Llamé / Visité / Descarté / No puedo atender + nota | CRM/TPS | Acción con fecha, responsable, motivo |
| 7 | Decisión C | ¿Respondió dentro del plazo? | TPS (reloj) | Vencimiento o "No puedo atender" → siguiente persona de la jerarquía (§4) |
| 8 | Cierre | Atendida / Descartada / Cerrada por revocación | TPS/CRM | Siempre con fecha y quién cerró |

Si nadie de la cadena responde, la alerta llega a `Pendiente de seguimiento humano`. **Es un estado abierto, no un
cierre**: sigue abierta hasta que alguien la marque como Atendida o Descartada.

**Excepción de crisis (v2, D5/D13)**: la capa determinista de crisis corre **siempre**. Si hay coincidencia, el
modo crisis (textos aprobados, Línea de la Vida, botón de crisis, 911) se activa aunque no haya consentimientos.
La **alerta** R4 se crea si está vigente el consentimiento `aviso_en_crisis`, aunque `compartir_familiar` esté
vencido o revocado; quienes la reciben ven **solo esa alerta**, nunca la tendencia ni el historial.

**Sin consentimiento `compartir_familiar` vigente**: Cochi conversa con normalidad, pero no clasifica, no guarda,
no crea alertas R1, R2, R3 ni R5 y no actualiza la tendencia (R4 solo por la excepción de crisis). Al terminar le
dice que le avisará a su familiar para que le ayude a activar de nuevo sus permisos. El familiar no recibe nada de
la plática; solo ve el aviso de permiso vencido con instrucciones (§7).

**Configuración inicial (consentimiento informado, D13)**: en el primer uso Cochi explica en voz alta y la persona
acepta, uno por uno: compartir con familiar, recordatorios, **aviso en crisis** ("si me dice que no quiere vivir,
avisaré aunque después me pida que no"), **contacto para momentos difíciles** (puede ser familiar, compadre o
Coordinación), **domicilio de emergencia** (solo lo ve Coordinación en R4 inminente), escalamiento a Coordinación.
Se llena también el formulario inicial de la ficha de conversación (`09` §3) y, si no tiene familiares, el alta
por voz del primero (`09` §1 caso C).

## 2. Clasificación: turno, sesión y día

Etiquetas con confianza `baja` se guardan **con su etiqueta y su confianza** (p. ej. `tristeza`/`baja`), se muestran
como "inconcluso" y no cuentan para ninguna regla. Reglas de interpretación por turno: `08` §3.

| Nivel | Cómo se calcula |
|-------|-----------------|
| Turno | El clasificador experimental devuelve señal + confianza + subseñales + temas + intención (`lexico_clasificador.json`, `diccionario_regional.json`). |
| Sesión (una plática) | Etiqueta = moda de las etiquetas de los turnos con confianza media o alta; empate → la del turno más reciente entre las empatadas. Confianza = moda de las confianzas de la etiqueta ganadora; empate → la menor. Si ningún turno cuenta: etiqueta del último turno con confianza `baja`. Un turno con la subseñal `percepcion_de_carga` aporta además `soledad`/media (D4). |
| Día (tendencia y R2) | Señal del día = moda de las etiquetas de las sesiones del día con confianza media o alta; empate → la de la sesión más reciente. Confianza del día = moda de la etiqueta ganadora; empate → la menor. Si ninguna sesión cuenta → `inconcluso`. |

- **Apertura y cierre (D14)**: `senal_apertura` y `senal_cierre` son la etiqueta del primer y del último turno de la
  sesión (`inconcluso` si su confianza es baja). Sirven para "la plática le ayudó" (MIS), sin texto.
- **Malestar físico (D3)**: `malestar_fisico` es un tema, no una emoción. Solo cambia la respuesta de Cochi; se guarda
  únicamente `hubo_malestar_fisico` (sí/no) para la línea base. Si la persona atribuye su ánimo al dolor, la confianza
  de `tristeza` de ese turno baja un nivel.

Cada plática crea su propia `Sesion`. La continuidad y R2 cuentan **días con plática**, no sesiones, para que
varias pláticas en un mismo día no pesen más que un día. Una sesión que la persona marcó "No era así" no cuenta.

## 3. Reglas y niveles de alerta

Principio: **una etiqueta suelta nunca genera alerta**; solo suma a la tendencia.

| Regla | Disparador | Nivel | Fuente |
|-------|-----------|-------|--------|
| R1 · Lo pide ella | La persona pide avisar a un familiar ("avísale a mi hija", "dile al Chava que me llame"), o toca «Pedir a {nombre} que me llame» en Mi familia (P22, con confirmación). Familiar resuelto con `09` §1. Basta la petición: Cochi **confirma en la misma respuesta**, sin pedir permiso | 1 | Solicitud explícita |
| R2 · Patrón repetido | Señal del día `tristeza` o `soledad` con confianza ≥ media en ⚙ **3 de los últimos 5 días con plática** (con consentimiento) | 2 | Historial de sesiones |
| R3 · Deja de usar la app | ⚙ **3 días** sin sesiones teniendo permiso vigente y sin "pausa" activa. Si la persona borró su historial, cuenta desde el borrado (P07) | 1 (aviso de continuidad) | Fechas de sesión |
| R4 · alta | Ideación: coincidencia del **léxico de crisis** nivel `alta` (determinista). La `posible_crisis` del clasificador con IA no crea la R4: sensibiliza el léxico y activa la pregunta directa (decisión del equipo, 24/11). La marca `[CRISIS]` de Cochi con IA recibe el mismo trato (25/11). Excepción (decisión C, 26/11, #36): si la plática ya estaba sensibilizada, una nueva sospecha de la IA crea la R4 `alta` Se avisa si está vigente `aviso_en_crisis` | 3 | `lexico_crisis.json` |
| R4 · inminente | Plan, medio a la mano, búsqueda de método, o ideación + estar solo (`lexico_crisis.json` nivel `inminente`). Se avisa si está vigente `aviso_en_crisis` | 4 | `lexico_crisis.json` |
| R5 · Solicitud administrativa | La persona confirma que quiere agregar a un contacto que no está en su lista (`09` §1 caso B): en la plática (al nombrarlo o al decir "agrega a…") o con el botón "Pedir a {principal} que agregue a alguien" (P07) | aparte (no es de bienestar) | Confirmación verbal |

### Niveles

| Nivel | Nombre interno (no se muestra en pantalla) | Descripción | Tolerancia de la primera persona ⚙ |
|-------|---------------------------------------------|-------------|--------------------------------------|
| 1 | Inquieto/Triste | Malestar ligero o falta de continuidad, sin urgencia | 24 h |
| 2 | Preocupado/Desesperado | Malestar repetido en varias pláticas; se recomienda actuar | 6 h |
| 3 | Al borde del colapso | R4 alta: ideación; atender en el menor tiempo posible | 1.5 h |
| 4 | Inminente | R4 inminente: plan, medio a la mano o búsqueda de método | 15 min |

Los nombres internos sirven al equipo; en pantalla se usan etiquetas en lenguaje simple (`04_pantallas_y_lenguaje.md` §4).
El nivel sale de la regla que se cumplió, no de una interpretación: el sistema **no** decide gravedad ni diagnostica.

**R5 va aparte**: no es una alerta de bienestar, no cuenta como "la alerta abierta" de la persona, no sube ni baja
niveles y puede coexistir con una alerta de bienestar. Usa la misma máquina de estados y la misma jerarquía, con
plazo ⚙ 72 h. Su motivo en la UI es "{persona} pidió agregar a {nombre}".

Reglas de operación:
- **Una sola alerta de bienestar abierta por persona** (R1–R4). Si se cumple una regla de nivel mayor, la alerta
  abierta **sube de nivel** (nunca baja) y el plazo de quien la tiene en ese momento se reinicia con la tolerancia
  del nuevo nivel (§6). Si la regla es del mismo nivel o menor, solo se agrega como evidencia. En ambos casos queda
  un `EventoAlerta`.
- **R4 alta** avisa primero al **contacto para momentos difíciles** (si es un familiar de la jerarquía, la alerta
  empieza con él y luego sigue la jerarquía sin repetirlo; si es Coordinación, va directo a Coordinación como en
  "sin familiares"; si no eligió ninguno, empieza en el orden 1). **#70 (29/11)**: si Coordinación, como contacto
  para momentos difíciles, no confirma contacto (la atiende o la descarta) en su plazo (⚙ 1.5 h), la alerta pasa al
  orden 1 y sigue la jerarquía como cualquier otra; Coordinación la sigue viendo y puede actuar. Después del último
  familiar vuelve a Coordinación y ahí se queda. Si mientras tanto sube a inminente, la toma Coordinación. Si ya había una alerta abierta, R4 alta la sube a
  nivel 3 y se queda con quien la tiene.
- **R4 inminente** avisa **al mismo tiempo** al contacto difícil, a toda la jerarquía y a Coordinación, que es
  responsable desde el inicio (si ya había una alerta abierta, sube a nivel 4, se avisa a quienes faltaban y la toma
  Coordinación; evento registrado). Si en ⚙ 15 min nadie confirma contacto, Coordinación llama al 911 con el
  domicilio de emergencia autorizado y lo registra (`llamo_911`). **La app nunca marca sola al 911.**
- R4: el sistema toma el control con el **protocolo de crisis** (`08` §4). Una retractación posterior ("no le
  avises") **no** cancela el aviso; solo una persona cierra la alerta, con motivo.
- **Sensibilizador de sesión (D4)**: si aparece `percepcion_de_carga` o "no me siento útil/querido", el léxico de
  crisis usa también los patrones `sensibles` durante el resto de la sesión.
- **R1**: si la petición es explícita y el familiar está resuelto, Cochi confirma en la misma respuesta. Si ya hay
  una alerta de bienestar abierta, el familiar nombrado **también la recibe** (puede verla y atenderla) sin cambiar
  responsable ni plazo (decisión del equipo, 19/11), para que lo que Cochi dijo sea verdad. Solo
  pregunta para **aclarar a quién** (caso ambiguo, `09` §1 caso D); si no se aclara, no se crea. Cochi **nunca
  ofrece** avisar por iniciativa propia, no repite la pregunta al despedirse y nada pasa a la sesión siguiente.
- **Sin familiares aceptados**: solo una alerta de **nivel 3 o 4** se crea, y va directo a Coordinación
  (`Notificada → Sin respuesta → Pendiente de seguimiento humano` en el mismo momento, con motivo "Sin familiares
  registrados"), siempre que haya consentimiento `escalamiento_coordinacion`. Los niveles 1 y 2 no crean alerta:
  Cochi sigue la conversación con mensajes de apoyo y temas que distraigan.
- R3 no se dispara si la persona activó "Pausa / estoy de viaje" (⚙ máx. 14 días). Se crea a la hora en que se
  revisa el reloj, no en el instante exacto en que se cumplieron los 3 días.

### Aviso a la persona mayor

- **Fuera de crisis**: Cochi no ofrece avisar ni anuncia avisos automáticos (R2, R3) en la conversación; aparece un
  **banner discreto** en la parte superior de su pantalla (textos en `04` §4). R2 se evalúa al cerrar la plática,
  así que su banner aparece en la pantalla de cierre. R3 no muestra banner.
- **R1**: como la persona lo pidió, Cochi lo confirma en la misma respuesta (`conversacion_guion.json → R1`) y
  además aparece el banner.
- **En crisis (R4)**: Cochi dice con transparencia que avisó (textos del protocolo, `08` §4) y aparece el botón de
  crisis.

El objetivo es transparencia sin que la persona sienta que la herramienta sirve para vigilarla.

### Justificación de umbrales (respuesta a la retroalimentación)

**"3 de los últimos 5 días con plática" (R2)**
- Con uso típico de 1 plática al día, cubre aproximadamente una semana laboral. Contar días evita que varias pláticas
  en una misma tarde difícil disparen el aviso.
- Falso positivo que produce: una mala racha corta (p. ej. un duelo reciente, un aniversario) dispara aviso aunque la persona
  ya esté acompañada. Mitigación: el aviso es descriptivo ("conviene conversar") y el familiar puede descartarlo con motivo.
- Falso negativo que produce: si la persona habla poco (1 plática cada 3 días), el patrón tarda ~2 semanas en verse; y una tristeza
  que el clasificador marca como "inconcluso" no suma. Mitigación: R3 (continuidad) y R1 (solicitud explícita) cubren otros caminos.
- Por qué no 2 de 5: con un clasificador experimental, dos lecturas erróneas bastarían para alertar → fatiga de alertas.
- Por qué no 4 de 5: la detección llegaría demasiado tarde para el propósito de "alerta temprana".
- Se ajustará con datos del piloto (tasa de alertas descartadas vs. atendidas).

**"3 días sin uso" (R3)**
- Falso positivo: viaje, visita familiar, celular descompuesto, hospitalización programada. Mitigación: botón "Pausa"
  y el aviso se presenta como **continuidad**, no como señal de ánimo.
- Falso negativo: la persona sigue usando la app pero está peor (lo cubren R2 y R4); o deja de usarla 2 días cada vez.
- Por qué no 1 día: demasiado ruido (un día sin hablar es normal). Por qué no 7: una semana es mucho tiempo para alguien que vive sola.

## 4. Jerarquía de contactos

- Cada familiar `autorizado` tiene un `orden` (1, 2, 3…) **único por persona**: no hay dos principales. El orden 1 es
  el familiar principal; los siguientes son contactos alternos. Un contacto `aceptado` que la persona todavía no
  autoriza no entra a la jerarquía (`09` §2).
- La notificación va a quien esté más arriba en la jerarquía, salvo que la regla indique otra primera persona: el
  **familiar nombrado** en R1 o el **contacto para momentos difíciles** en R4 alta. Después sigue la jerarquía en su
  orden, sin repetir a esa persona.
- Si **vence su plazo** o marca **"No puedo atender"**, pasa a la siguiente persona. Después del último familiar
  sigue Coordinación (si hay consentimiento `escalamiento_coordinacion`).
- Si la alerta pasó solo porque **venció el plazo**, quienes ya la recibieron la **siguen viendo** y pueden registrar
  Llamé / Visité / Descarté hasta que se cierre. En R4 inminente todos la reciben desde el inicio.
- Quien marcó "No puedo atender" la sigue viendo solo en lectura.
- **"No puedo atender" sin tenerla asignada** (#69, prueba del 29/11): quien la recibió (le llegó y pasó, se le avisó
  aparte con «avísele a…» o en R4 inminente) también puede marcarlo. No es una transición: queda como acción, la
  alerta sigue con su responsable y él la ve en solo lectura. Cuando la alerta pasa a la siguiente persona (por
  plazo o por "No puedo atender"), **se salta a quien ya marcó que no puede** (evento con el motivo).
- "Descarté" **cierra la alerta para todos** y ya no pasa a nadie: la app lo confirma antes de registrarlo.

## 5. Máquina de estados de una alerta

Estados válidos (no agregar otros): `Nueva`, `Notificada`, `En revisión`, `Atendida`, `Descartada`,
`Sin respuesta`, `Pendiente de seguimiento humano`, `Cerrada por revocación`. R4 inminente y R5 usan los mismos.

```
Nueva ──(aviso a la primera persona; automático)──► Notificada
Notificada ──(la persona responsable abre el detalle)──► En revisión
Notificada | En revisión | Sin respuesta | Pendiente de seguimiento humano
    ──(Llamé/Visité + nota, de alguien de la cadena que ya la recibió y puede actuar, o de Coordinación)──► Atendida
Notificada | En revisión | Sin respuesta | Pendiente de seguimiento humano
    ──(Descarté + motivo, ídem)──► Descartada
Notificada | En revisión ──(vence plazo o "No puedo atender" de la persona 1)──► Sin respuesta   [responsable := persona 2]
Sin respuesta ──(vence plazo o "No puedo atender"; quedan familiares)──► Sin respuesta   [responsable := siguiente; evento de reasignación]
Sin respuesta ──(vence plazo o "No puedo atender" del último familiar)──► Pendiente de seguimiento humano   [responsable := Coordinación]
Pendiente de seguimiento humano ──(R4 alta con Coordinación como contacto difícil, en su primera posición: vence su plazo)──► Sin respuesta   [responsable := orden 1; #70]
alerta abierta R1, R2, R3 o R5 ──(la persona revoca compartir_familiar)──► Cerrada por revocación
```

- Estados abiertos: Nueva, Notificada, En revisión, Sin respuesta, Pendiente de seguimiento humano.
- Estados finales: Atendida, Descartada, Cerrada por revocación. No se reabren.
- Subir de nivel **no cambia el estado**: crea un `EventoAlerta` con `de_estado = a_estado` y motivo "sube a nivel N".
- **R4 inminente** y **sin familiares** usan las mismas flechas en el mismo momento:
  `Nueva → Notificada → Sin respuesta → Pendiente de seguimiento humano`, con Coordinación como responsable
  (eventos registrados; en inminente los familiares quedan notificados en paralelo y cualquiera puede registrar acción).
- Si no hay contacto alterno aceptado: de `Notificada/En revisión` al vencer pasa directo a `Sin respuesta`
  y en el mismo momento a `Pendiente de seguimiento humano` (dos eventos registrados).
- **"Solicitar apoyo humano"** (pantalla C del familiar principal; decisiones del equipo en P05 y P08): si hay una
  alerta de bienestar abierta, se registra la acción `solicito_apoyo` y la alerta pasa a Coordinación de inmediato
  (`Sin respuesta` → `Pendiente de seguimiento humano`). **Solo la recibe Coordinación**: quienes ya la tenían la siguen
  viendo, pero no se avisa a nadie más de la familia. Si después llega una R4 inminente, se avisa a toda la familia
  como en cualquier inminente. Si no hay alerta abierta, o la persona no dio consentimiento de escalamiento, no se
  hace nada y se explica por qué.
- Si no hay consentimiento `escalamiento_coordinacion`: la alerta queda en `Pendiente de seguimiento humano`
  visible para persona mayor y familiares, **sin** asignarse a Coordinación (se registra el motivo).
- La revocación de `compartir_familiar` **no** cierra una R4 abierta (la cierra una persona).
- Ver la lista de alertas no la abre; abrir el detalle sí (Notificada → En revisión).
- Toda transición crea un `EventoAlerta` (de_estado, a_estado, fecha, actor, motivo). Nada se borra.
- **El sistema nunca transita a Atendida.** Solo transiciones por vencimiento, revocación, R4 inminente y "sin
  familiares" son automáticas.

## 6. Plazos y "tiempo restante"

- Tolerancia de la persona en la posición `k` de la cadena (k = 0 la primera, Coordinación incluida al final):
  `tolerancia(nivel, k) = max(base(nivel) − k × ⚙1 h, min(base(nivel), ⚙30 min))`.

  | Nivel | Persona 1 | Persona 2 | Persona 3 (p. ej. Coordinación) |
  |-------|-----------|-----------|----------------------------------|
  | 1 | 24 h | 23 h | 22 h |
  | 2 | 6 h | 5 h | 4 h |
  | 3 | 1.5 h | 30 min | 30 min |
  | 4 | 15 min (Coordinación responsable desde el inicio) | — | — |
  | R5 | 72 h | 71 h | 70 h |

- Plazo vigente = `inicio_responsable + tolerancia(nivel, k)`. Se reinicia al cambiar de responsable y al subir de nivel.
- Vence cuando `ahora >= plazo vigente`.
- La UI muestra "vence en 5 h" / "venció hace 2 h" calculado con el reloj simulado.
- Un job `revisar_reloj(ahora)` (llamado al consultar alertas y al adelantar el reloj) aplica las transiciones por
  vencimiento y evalúa R3.

## 7. Revocación, permiso vencido, consentimientos y baja

- **Revocación**: la persona puede retirar `compartir_familiar` desde Ajustes o por voz ("ya no quiero compartir").
  Efecto inmediato: alertas abiertas R1, R2, R3 y R5 → `Cerrada por revocación`; fecha en CRM. El familiar **ya no
  ve nada** (ni tendencia, ni historial, ni alertas, tampoco las cerradas): solo el aviso "{nombre} dejó de compartir
  el {fecha}". Excepción: una R4 abierta sigue abierta y quienes la recibieron ven **solo esa alerta**. El vínculo no
  cambia: lo que se retira es el permiso. La persona decide si conserva o borra su historial.
- **Borrar mi historial** (decisión del equipo en P07): borra las señales de sus pláticas (`Sesion`). Se conservan
  las alertas y lo que hizo cada persona con ellas, el historial de permisos, las tomas de medicamentos y la ficha
  (que se borra rasgo por rasgo). Queda un `EventoTecnico` `historial_borrado` con la fecha, y R3 cuenta desde ahí.
- **Permiso vencido** (no revocado): no se comparte nada; el familiar ve solo el aviso de permiso vencido con
  instrucciones para ayudarle a renovarlo desde la app de la persona. El aviso sale de `Consentimiento.vence_en`,
  no de las sesiones, así que no revela si la persona platicó. El familiar **no puede** activar el permiso.
- **Tipos de consentimiento**: `compartir_familiar` · `medicamentos` · `ubicacion` · `escalamiento_coordinacion` ·
  `aviso_en_crisis` · `domicilio_emergencia`. Cada uno se otorga y revoca por separado. Revocar `aviso_en_crisis`
  exige que Cochi explique la consecuencia ("si un día me dice que no quiere vivir, no podré avisar a nadie") y una
  segunda confirmación.
- Vigencia: un consentimiento está vigente si fue otorgado, no fue revocado y `vence_en` es posterior al reloj.
- Fallecimiento (decisión del equipo del 26/11, sin construir; detalle en `06_decisiones_etapa_final.md` §B.2): en la
  configuración inicial la persona elige borrar su historial (por omisión) o dejar un resumen a un familiar. El
  familiar autorizado puede pedir «Resumen por fallecimiento» solo después de 7 días sin platicar; con el acta
  verificada por Coordinación se trata como baja de cuenta: alertas abiertas → `Cerrada por revocación` con motivo
  "baja de la cuenta".

## 8. Taxonomía emocional del MVP (a validar con especialistas)

`tranquilidad` · `alegría` · `nostalgia` · `tristeza` · `soledad` · `inquietud` · `enojo` · `inconcluso`

En la UI se muestran como **señales** ("señales de soledad"), nunca como estados de salud.
Subseñales (no se muestran solas, apoyan reglas): `percepcion_de_carga` (cuenta como `soledad` media para R2).
Temas no emocionales (no se guardan): `malestar_fisico`.

## 9. Modo real: cuentas, registro y hora real (P21)

Con `MODO=real` (en `api/.env`) la API deja de ser la demo; con `MODO=demo` (por omisión) todo sigue como en las
secciones anteriores. En esta etapa el modo real también se prueba **solo con datos ficticios** (CLAUDE.md, regla 10):
ninguna persona real lo usa hasta que el aviso de privacidad tenga revisión legal 🔎.

**Un usuario por persona** (decisión del usuario, 28/11). La persona mayor, cada familiar, Coordinación y
Administración tienen su propia cuenta; nadie entra «dentro» de la cuenta de otro. Así siguen valiendo la matriz de
`03`, la jerarquía (§4), «Dejar de compartir» (§7) y el registro de quién cerró cada alerta.

**Registro** (la primera vez que se abre la app): «¿Quién va a registrarse?»
1. **La persona mayor**: escribe su nombre y su teléfono (10 dígitos), crea su **PIN de 8 dígitos**, acepta el aviso
   de privacidad y hace la configuración inicial con Cochi (permisos uno por uno, ficha y su primer familiar, como en
   `docs/04` §3 punto 3). Puede agregar a más familiares.
2. **Un familiar o cuidador**: crea su cuenta (nombre, teléfono, correo, contraseña y parentesco) y acepta el aviso; luego escribe los datos
   de la persona (nombre y teléfono), le crea su PIN de 8 dígitos (ligado al correo del cuidador para recuperarlo en
   P23) y agrega a los demás familiares. **Los permisos y quién ve qué los decide la persona**: en su primera entrada
   acepta el aviso y Cochi le pregunta cada permiso y si autoriza al cuidador (queda como principal, `orden` 1) y a
   los demás (reglas 2 y 5c). Hasta entonces el cuidador ve «Esperando que {nombre} confirme» y nada de sus señales.

**Familiares agregados**: cada uno recibe un **código de invitación** de un solo uso (⚙ 72 h, el mismo token de
`09` §2). En P21 lo ve en pantalla quien lo agregó, para compartirlo; en P23 llega por correo. Con el código, el
familiar crea su contraseña y entra sin acceso hasta que la persona lo autoriza (`09` §2 paso 4).

**Entrar**: la persona mayor con su **teléfono y su PIN de 8 dígitos**; familiares y Coordinación con **correo y
contraseña**. Tras 3 intentos fallidos hay que esperar 5 min, luego 10 min y después 1 h (como Administración, P18).
La sesión queda guardada en el teléfono hasta que la persona toque «Cerrar sesión»; entonces se vuelve a pedir.
Coordinación y Administración no se registran solas: sus cuentas las crea el equipo.

**Olvidó su PIN** (P21, mientras no hay correo real): el familiar principal le pone uno nuevo desde su cuenta. Queda
registrado quién y cuándo, y en la siguiente plática Cochi se lo dice a la persona («{familiar} cambió su PIN el
{fecha}»), para que nada pase a sus espaldas. En P23, además, por enlace al correo ligado.

**Hora real**: en modo real `clock.ahora()` es la hora real y la API revisa vencimientos y escalamientos ⚙ cada minuto
(en la demo solo al adelantar el reloj). No hay Panel de demo, ni usuarios de prueba, ni semilla: la base arranca
vacía, salvo Coordinación y Administración.

**IA en modo real**: igual que en la demo, la prende o apaga Administración (P18). En P21 no se bloquea (decisión del
usuario, 28/11): solo se prueba con datos ficticios y el lanzamiento usará otra cuenta de Claude, con contrato de cero
retención, antes de cualquier persona real 🔎.

**Respaldos**: una copia de la base al día, se conservan las últimas ⚙ 7, fuera de git. Cifrado de respaldos y
PostgreSQL llegan con la nube (`06` §C.2).

**Avisos push y correo (P23)**: con Firebase y el correo configurados (`docs/CONFIGURAR_AVISOS_Y_CORREO.md`):
- Cuando una alerta queda **notificada a alguien** (al crearse, al escalar al siguiente, o a todos en una R4
  inminente), esa persona recibe un aviso push con un texto fijo, **sin nombres ni nada de la persona mayor**:
  «Corazón Chilango: tiene un aviso nuevo. Ábralo en la app.» El detalle se ve al abrir la app, con las mismas reglas
  de `03`. Lo reciben los familiares y Coordinación con sesión abierta en un teléfono; nunca la persona mayor.
- El **código de invitación** llega también al correo del familiar (sigue mostrándose a quien lo agregó).
- **Olvidé mi PIN**: la persona (o quien la ayude) pide un código; llega al correo ligado (el del cuidador que la
  registró, si ella lo autorizó; si no, el de su familiar principal; sin familiares autorizados, a nadie). Con el código (un solo uso, ⚙ 30 min, 3
  intentos) pone un PIN nuevo; Cochi se lo dice en la siguiente plática, como cuando lo cambia el principal. El mensaje
  es el mismo exista o no la cuenta.
- Sin configuración, nada cambia: los avisos se ven al abrir la app y los códigos se comparten a mano.
- Ningún aviso ni correo lleva texto de pláticas (regla 1).


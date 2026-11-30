# 09 · Flujo de contactos, alta de familiares y ficha de conversación

## 1. Mención de un familiar en la plática

Disparador: el clasificador devuelve `familiar_mencionado` (nombre, apodo y/o parentesco: "mi hijo Salvador", "el Chava").

1. Buscar en CRM los vínculos `aceptado` o `autorizado` de la persona por nombre, `apodos` y parentesco (sin acentos,
   minúsculas; además la tabla `data/seed/apodos.json`: Chava = Salvador, Pepe = José…).
2. Resolver:

| Caso | Condición | Cochi | Sistema |
|------|-----------|-------|---------|
| A | Coincide con un vínculo | No ofrece agregar a nadie. Si hay petición (R1), confirma inline (+ banner) | Alerta R1 con el **familiar nombrado** como primera persona (aunque no sea el orden 1); después sigue la jerarquía sin repetirlo |
| B | No coincide y **hay** familiares | "{Nombre} no está en su lista. ¿Quiere que le pida a {principal} que agregue a {Nombre}?" (responde a una petición de la persona; no es un ofrecimiento por iniciativa propia) | Si "sí": **R5 · solicitud administrativa** al orden 1 (si vence → siguiente de la jerarquía), con `confirmacion_verbal_en` registrada. También al decir "agrega a…" (si no dice el nombre, Cochi lo pregunta) o con el botón "Pedir a {principal} que agregue a alguien" en Mi familia (P07) |
| C | **No hay ningún** familiar | Durante una plática: solo apoyo y un tema para seguir platicando (decisión del 18/11; R1 no crea alerta). El alta por voz del primer familiar (nombre, parentesco, teléfono, correo) se hace en la **configuración inicial** o desde Ajustes | Vínculo `invitado` + enlace de activación al correo |
| D | Ambiguo (2 coincidencias o "mi hijo" con 2 hijos) | "¿Se refiere a Salvador o a Miguel?" | — |
| E | Mención sin intención de contacto ("Salvador vino ayer") | Solo conversa | — |

## 2. Alta de un familiar (formulario en la interfaz del familiar principal, o caso C por voz)
Campos: nombre, parentesco, teléfono (**10 dígitos, sin espacios**; se guarda como `+52 55 0000 0441`, P20),
**correo**, **apodos** (lista). El contacto nuevo entra **al final de la
jerarquía** (`orden` siguiente; `01` §4).
1. Se crea el `Familiar` y el `Vinculo` en el grafo de la persona con estado `invitado`.
2. Se genera un **enlace de activación de un solo uso con caducidad** ⚙ (72 h) enviado al correo; el familiar crea
   su contraseña ahí. Nunca se envía una contraseña por correo. (En la demo el enlace se muestra en el Panel de demo.)
3. Al activar → `aceptado`, pero **sin permisos de consulta**.
4. En la siguiente sesión Cochi pregunta: "Ya quedó {nombre} en su lista. ¿Quiere que también vea cómo ha estado?"
   → solo con "sí" pasa a `autorizado`. Ambas respuestas se registran.

En **modo real** (P21, `01` §9) el enlace es un **código de invitación**: en P21 se muestra a quien agregó al
familiar, para compartirlo; en P23 llega por correo. Los familiares se agregan al registrarse (la persona o el
cuidador) o después, como siempre. Si los agregó un **cuidador** antes de que la persona entrara, su primera plática
empieza por la configuración inicial y Cochi pregunta primero por el cuidador ("{nombre} le ayudó a registrarse en la
app. ¿Quiere que vea cómo ha estado?") y luego por cada uno (`alta_por` = `cuidador`).

**Contacto único (P24, pieza 3 de la retroalimentación docente; #73 y #74).** El teléfono identifica al contacto: si
ya es de alguien (por ejemplo, un hijo que ya es contacto de su papá), no se crea otro, solo el vínculo, con el
parentesco, los apodos y el nombre que dio quien lo agrega; el contacto conserva su nombre y su correo. A quien lo
agrega se le responde igual exista o no (mismo tipo de respuesta, código, correo al que escribió e identificador sin el
nombre), y en su lista lo ve con el nombre que le dio hasta que el contacto acepta. Si el contacto ya tiene cuenta,
acepta en su app («{persona} lo agregó como contacto») o con el código y su contraseña de siempre; las invitaciones que
le llegaron antes de abrir su cuenta solo se aceptan con su código. Después, la persona lo autoriza como siempre. El
mismo teléfono dos veces para la misma persona se rechaza. El teléfono lo cambia el propio familiar desde Cuenta, o el
principal mientras el contacto no tenga cuenta; queda un evento en cada persona que lo tiene, sin los números.

**Contacto para momentos difíciles al autorizar (#72, 29/11).** En modo real la configuración inicial pide el contacto
antes de que la persona autorice a su familia, así que solo puede elegir «Nadie por ahora» o Coordinación (con una nota:
"Su familia aparecerá aquí cuando usted la autorice…"). Por eso, cuando autoriza a un familiar (con Cochi o en Mi
familia, también al aprobar una solicitud) y su contacto es «Nadie» o Coordinación, se le pregunta **una vez**: "Una
cosa más: si un día me dice que no quiere vivir, ¿quiere que {nombre} sea a quien le aviso primero?". Solo cambia con
su "sí" (regla 5c); con "no", o si no contesta, se queda como estaba. Si ya tiene a un familiar, no se pregunta.

## 3. Ficha de conversación
No es un perfil de personalidad: describe **cómo le gusta platicar** a la persona.

| Campo | Ejemplo |
|-------|---------|
| nombre_preferido | "Frank" |
| trato | usted / tú |
| estilo | "le gusta bromear", "prefiere que le hablen derecho", "usa groserías y no le molesta" |
| diccionario_personal | "ando del nabo = ando mal", "Chava = Salvador" |
| temas_que_alegran | "su viaje a Acapulco", "su juventud" |
| temas_sensibles | "su esposa fallecida" (Cochi no los inicia) |
| habitual | "habla de sus dolores casi todos los días" |
| preferencias | "espera mi confirmación antes de avisar" (aplica a R1, R5 y recordatorios; **nunca** a R4) |

Ciclo de cada rasgo (`RasgoFicha.estado`): `propuesto` (por IA en la primera sesión o en la revisión semanal ⚙, o
por el formulario inicial) → `editado` (familiar principal en su pantalla, opcional) → `confirmado` (la persona por
voz: "Su hijo comenta que a usted le gusta que le hablen derecho, ¿es así?") | `rechazado`.
Solo los `confirmados` llegan al prompt de Cochi. La persona puede ver y borrar cualquier rasgo.

Agregar rasgos (P20, #44):
- **La persona** escribe uno en "Así me gusta platicar" → `confirmado` con origen `formulario` (lo escribió ella).
- **El familiar principal** propone uno nuevo en su pantalla de la ficha → `propuesto` con origen `familiar`; solo
  llega a Cochi cuando la persona lo confirma (regla 5c).
- "Cómo le llamo" y "Cómo le hablo" tienen un solo valor: el nuevo reemplaza al anterior. Los demás campos se acumulan.
- Hasta 200 caracteres. Antes de llegar a Claude pasan por el mismo seudonimizador que los demás rasgos (nombres por
  fichas; teléfonos y correos fuera).

Límites: la ficha ajusta tono, temas, interpretación de mexicanismos/apodos y puede bajar un nivel la confianza de
`tristeza` cuando habla de dolor si es "habitual". **Nunca** modifica R1, R4 ni un aviso ya disparado. La IA no
guarda inferencias sin confirmar.

## 4. Línea base personal (MIS)
Después de ⚙ 14 días con sesiones, la tendencia compara a la persona **consigo misma**: frecuencia habitual de
cada señal y de `malestar_fisico` (este último solo como conteo de días, sin detalle). Se resaltan cambios
("menos días con tranquilidad que su semana habitual"), no valores absolutos. Antes de 14 días se muestra
"Aún conociendo su forma de platicar".

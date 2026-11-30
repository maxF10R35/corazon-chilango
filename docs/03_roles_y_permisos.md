# 03 · Roles y permisos

Implementar como una función de autorización central en `api/app/domain/permisos.py`
(`puede(actor, accion, recurso) -> bool`) con pruebas por cada celda de la matriz.
Integra las decisiones del 2026-11-18 (jerarquía) y del paquete v2 (contactos, ficha, crisis).

| Rol | Registrar | Consultar | Modificar | Cerrar |
|-----|-----------|-----------|-----------|--------|
| **Persona mayor** | Conversaciones, medicamentos, consentimientos; **familiares solo si no tiene ninguno registrado** (caso C, por voz; en modo real, uno o varios durante su registro, P21); **rasgos de su ficha** escritos por ella, que quedan confirmados (P20) | Su historial de señales, sus alertas, su ficha de conversación y, desde P22, el teléfono de sus familiares autorizados (para llamarles) | Consentimientos, contacto para momentos difíciles, domicilio de emergencia, medicamentos, pausa; marcar "No era así"; pedir a su principal que agregue a alguien (R5); borrar su historial de señales; **confirmar o rechazar** rasgos de su ficha y permisos de contactos nuevos | Revoca accesos (no cierra alertas) |
| **Familiar principal** (`autorizado`, `orden` 1) | Su acción ante una alerta (incluye "No puedo atender"); **alta de contactos nuevos** (formulario con correo y apodos) a partir de una R5 o por iniciativa propia | Tendencia semanal (confianza solo en el resumen), línea base y alertas; medicamentos solo con permiso; **nunca** transcripciones | Estado de la alerta y notas; **edita o descarta rasgos propuestos** de la ficha y **propone rasgos nuevos** (P20); **cambia el PIN de la persona** si lo olvidó (P21: queda registrado y Cochi se lo dice) (los editados quedan pendientes de confirmación de la persona; lo confirmado solo ella lo borra); ve la **lista de contactos** (sin teléfonos); **nunca** consentimientos ni permisos de otros contactos | Alertas que recibió y puede atender, con motivo |
| **Cuidador que registró a la persona** (P21, modo real; mientras ella no entra a la app) | La cuenta de la persona (nombre, teléfono, PIN) y los demás familiares | **Nada** de la persona: solo «Esperando que {nombre} confirme» y la lista de quienes agregó | — | — · Cuando ella entra decide: si lo autoriza pasa a familiar principal (`orden` 1); si no, ya no agrega ni ve nada |
| **Contacto alterno** (`autorizado`, `orden` ≥ 2) | Su acción ante la alerta que le llegó (incluye "No puedo atender", aunque ya no la tenga asignada: #69) | **Solo** las alertas que le llegaron por la jerarquía o en R4 inminente; las sigue viendo aunque pasen al siguiente | Estado y notas de esas alertas | Esas alertas, con motivo, salvo si marcó "No puedo atender" (solo lectura) |
| **Contacto para momentos difíciles** (`Persona.contacto_dificil`) | Su acción ante una R4 | Solo las alertas R4 donde fue notificado (además de lo que le toque por su `orden`) | Estado y notas de esa alerta | Esa alerta, con motivo |
| **Contacto nuevo** (`aceptado`, sin autorizar) | — | Solo "Ya está en la lista de {persona}. Cuando le dé acceso, lo verá aquí" | — | — |
| **Coordinación CC** (Coordinación del piloto, "seguimiento humano") | Intentos de contacto, derivación, **llamada al 911** (`llamo_911`) | **Solo** alertas en `Pendiente de seguimiento humano` con consentimiento de escalamiento (y, desde #70, la R4 alta que tuvo primero como contacto para momentos difíciles, mientras la tiene la familia): ID seudónimo, nombre de pila, teléfono ficticio, nivel, regla, fechas e intentos previos. El teléfono **solo** después de que ningún familiar respondió (o desde el inicio en R4 inminente). **Domicilio de emergencia solo en R4 inminente abierta** y con su consentimiento. **No** ve tendencia, señales, ficha ni historial. Ve su horario de cobertura y, desde P24, tres indicadores agregados del servicio, sin nombres (#75) | Asignación y notas | Esas alertas, con motivo |
| **Familiar tras revocación o con permiso vencido** | — | **Nada**: solo el aviso de revocación, o el de permiso vencido con instrucciones. Excepción: una R4 abierta que haya recibido (solo esa alerta) | — | — |
| **Familiar con solicitud pendiente** | Solicitud de acceso | Nada de la persona (solo "Su solicitud está pendiente") | — | — |
| **Administración** (P18, equipo técnico; entra con contraseña) | Cambios de los interruptores de IA (Cochi y clasificador), con quién y cuándo | Estado de los servicios, número de personas mayores, familiares principales y demás contactos, cifras de uso de la IA y conteos de seguridad (solo números), parámetros ⚙ | Los interruptores, para todos desde la siguiente plática | — · **No ve nada de una persona**: ni nombres, señales, alertas ni fichas |
| **Panel de demo** (solo local; antes «Demo/Admin») | Adelantar reloj, reiniciar semilla, ver enlaces de activación simulados | Bitácora: eventos de alerta (con quién hizo cada cambio), eventos técnicos y pláticas (solo los campos que se guardan; nunca texto) | — | — |

## Casos que la demo debe probar
1. Dos familiares piden acceso y la persona solo autorizó a uno → el autorizado ve tendencia y alertas; el otro ve
   "Su solicitud está pendiente"; la solicitud queda en `EventoTecnico` y la persona la ve en Ajustes.
2. El alterno intenta ver una alerta que no le llegó → 403 y mensaje claro.
3. El familiar intenta modificar un consentimiento → 403.
4. Coordinación intenta ver la tendencia o la ficha → 403; intenta ver el teléfono de una alerta que no está en
   `Pendiente de seguimiento humano` → 403.
5. Tras revocación, el familiar consulta → no ve nada (ni alertas cerradas ni tendencia); solo
   "{nombre} dejó de compartir el {fecha}". Si había una R4 abierta que recibió, ve solo esa alerta.
6. Con permiso vencido, el familiar consulta → no ve nada; solo el aviso de permiso vencido con instrucciones.
7. Quien marcó "No puedo atender" intenta registrar Llamé/Visité/Descarté en esa alerta → 403. Desde #69 (29/11),
   también puede marcarlo quien recibió la alerta sin tenerla asignada: no cambia al responsable, queda en solo
   lectura y, si después la alerta le tocara, pasa a quien sigue.
8. La persona mayor intenta dar de alta un familiar teniendo ya familiares → 403; Cochi ofrece pedírselo al
   principal (R5).
9. Un contacto recién activado consulta la tendencia → 403 hasta que la persona lo autoriza por voz.
10. El familiar edita un rasgo de la ficha → queda `editado`; Cochi no lo usa hasta que la persona lo confirma.
11. Coordinación intenta ver el domicilio de emergencia fuera de una R4 inminente → 403.
12. Un rol que no es Administración, o alguien sin sesión de administración, pide el estado, las cifras o cambia un
    interruptor → 403 (o 401 sin sesión).
13. Administración pide la tendencia, las alertas o la ficha de una persona → 403.
14. Tres contraseñas equivocadas seguidas → hay que esperar 5 min; si vuelve a fallar tres veces, 10 min; después,
    1 h cada vez. Una contraseña correcta reinicia la cuenta.
15. (P19) Un familiar que no es el principal, o el principal sin el permiso `medicamentos`, propone un medicamento →
    403. El principal con el permiso lo propone → queda `propuesto` y no suena ni cuenta hasta que la persona lo
    confirma.
16. (P19) Un contacto alterno, Coordinación o Administración piden los eventos o las series del panel → 403.
17. (P20) La persona agrega un rasgo a su ficha → queda `confirmado` con origen `formulario` y Cochi lo usa desde la
    siguiente plática. Si es «nombre» o «trato», reemplaza al anterior.
18. (P20) El familiar principal propone un rasgo nuevo → queda `propuesto` con origen `familiar` y Cochi no lo usa
    hasta que la persona lo confirma (regla 5c). Un contacto alterno, Coordinación o Administración lo intentan → 403.

Modo real (P21, `01` §9; en la demo siguen los usuarios de prueba con `X-Demo-User`):

19. Sin sesión → 401 en todo, salvo registrarse, entrar, activar un código de invitación y leer el aviso de
    privacidad. En modo real `X-Demo-User` no sirve (401) y las rutas `/demo/*` no existen (404).
20. Con sesión pero sin aceptar la versión vigente del aviso → 403 en todo, salvo leer y aceptar el aviso y cerrar
    sesión. Aplica a la persona y a los familiares (los dueños de los datos); Coordinación es personal del piloto y
    su cuenta la crea el equipo.
21. Un cuidador registra a la persona → antes de que ella entre, acepte el aviso y lo autorice, el cuidador pide su
    tendencia o sus alertas → 403 («Esperando que {nombre} confirme»); sí puede agregar familiares y ver la lista.
    Ella lo autoriza → familiar principal, `orden` 1. Ella entra y dice que no → ya no agrega familiares ni ve la lista.
22. Un familiar que no es el principal, Coordinación o Administración intentan cambiar el PIN de la persona → 403.
    El principal lo cambia → quedan `pin_cambiado_por` y `pin_cambiado_en`, se cierran las sesiones abiertas de la
    persona (S1, cierre de P23: por si alguien más conocía el PIN) y Cochi se lo dice en la siguiente plática una sola
    vez.
23. Tres PIN o contraseñas equivocados seguidos → hay que esperar 5 min; luego 10 min y después 1 h. Uno correcto
    reinicia la cuenta. El mensaje no dice si el teléfono o el correo existen.
24. «Cerrar sesión» revoca el token: con ese token → 401.

P22:

25. La persona ve el teléfono de sus familiares **autorizados** en Mi familia; de los invitados, aceptados o con
    solicitud pendiente, no. Con «Pedir a {nombre} que me llame» se crea una R1 nivel 1 a ese familiar, igual que si
    lo pidiera en la plática (sin consentimiento vigente no se crea, regla 2). A un familiar no autorizado → 409.

P23:

26. Un aviso push solo llega a quien la alerta quedó **notificada** (la misma regla que ver esa alerta); el texto es
    fijo y no dice de quién es. La persona mayor nunca recibe avisos push de sus alertas.
27. «Olvidé mi PIN»: pedir el código responde igual exista o no la cuenta; el código llega solo al correo ligado (el
    del cuidador solo si ella lo autorizó; si no, el del principal); ⚙ 3 códigos por hora; con
    un código equivocado 3 veces, o vencido, o ya usado → hay que pedir otro. Solo cambia el PIN de esa persona. Al
    ponerlo se cierran sus sesiones de antes (S1) y entra con una nueva; los intentos se cuentan en un solo paso en la
    base, así que varios a la vez no pasan de 3 y un código solo sirve una vez (S2).
28. Un familiar o Coordinación registran el identificador de **su** teléfono; al cerrar sesión se borra.
29. R4 alta con Coordinación como contacto para momentos difíciles (#70, 29/11): la familia no la ve mientras la
    tiene Coordinación; si vence su plazo, el orden 1 la recibe (y después los demás, saltando a quien marcó «No
    puedo atender»), y Coordinación la sigue viendo y atendiendo. Después del último familiar vuelve a Coordinación.
30. Contacto único (P24, #73): una persona agrega un teléfono que ya es contacto de otra → no se crea otro contacto,
    solo el vínculo; la respuesta es la misma exista o no; el contacto acepta (en su app si ya tenía cuenta cuando lo
    invitaron; si no, con su código) y luego la persona lo autoriza. Mientras no acepta, no la ve entre sus personas.
31. Teléfono de un contacto (P24, #74): lo cambia él mismo; el principal, solo si el contacto no tiene cuenta (409
    `tiene_cuenta`); otro familiar o la persona mayor → 403; a un teléfono que ya es de otro contacto → 409.


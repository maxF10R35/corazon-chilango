# Decisiones pendientes (lista final, P11)

Junta todas las «Decisiones pendientes» de `docs/BITACORA.md` (P00 a P10) y lo marcado con 🔎 en los documentos.
Cada una se revisó contra las fases siguientes y contra el código el 23/11/2026: aquí quedan las que **siguen
abiertas** (§1) y, para que no se vuelvan a preguntar, las que **ya se resolvieron** (§2).

## 1. Abiertas

### A. Validación con especialistas (crisis)

| # | Qué falta decidir o validar | Origen | Estado hoy |
|---|------------------------------|--------|------------|
| 1 | El léxico de crisis y sus patrones, las metas de evaluación y un **conjunto de casos reservado** (que no se haya usado para ajustar el léxico) | Integración v2, P13 | 33/33 en el conjunto actual (`api/tests/eval/`); sin conjunto reservado |
| 2 | Los **textos del protocolo de crisis** (guion de Cochi), incluidos los que cambiaron en P07 y P10 y los `*_sin_aviso` | v2, P06, P07, P10 | Aprobados por el equipo, sin validar por especialistas (🔎) |
| 3 | La guía de Coordinación en R4 inminente («Si al vencer el plazo nadie ha confirmado contacto…») y la explicación de «Pendiente» en R4 inminente | P09, P10 | En `app/src/copy/es-MX.ts`, marcados 🔎 |
| 4 | Los **15 minutos** antes de que Coordinación llame al 911 en R4 inminente | `docs/06` §A 🔎 | Es el plazo del nivel 4 en `config_reglas.json` |
| 5 | «Moverse a otro lugar» como indicación en crisis (en lugar de retirar el objeto) | `CAMBIOS_v2` | Implementado así (`docs/08` §4) |
| 6 | La respuesta de crisis del Escenario 6 es un solo bloque largo (agradecimiento, aviso, dolor, pregunta directa, Línea de la Vida): ¿conviene partirla? | P07 | Sin cambio |
| 7 | Capacitación de Coordinación en primeros auxilios psicológicos y revisión semanal de las señales inconclusas | `docs/06` §A y §B 🔎 | Propuesta en `docs/06`; no implementada |
| 8 | Desacuerdos del clasificador con hablantes de la CDMX («padre», «me muero de risa», «comimos rico», «nomás les doy lata») y el diccionario regional | P04, P13 | Medidos en el evaluador; sin validar |

### B. Reglas, plazos y Coordinación

| # | Qué falta decidir | Origen | Estado hoy |
|---|-------------------|--------|------------|
| 9 | **Justificar ante el docente** los plazos 24 h / 6 h / 1.5 h, la hora menos por cada salto (mínimo 30 min) y los 15 min del nivel 4, como se hizo con «3 de 5 días» | P00 | Implementados en `config_reglas.json`; falta la justificación escrita |
| 10 | Confirmar los **nombres visibles de los niveles** («Conviene platicar pronto», «Conviene actuar hoy», «Atender cuanto antes», «Atender de inmediato») | P00 | En la app como propuesta (`docs/04` §4) |
| 11 | Confirmar que **fuera del horario** de Coordinación los plazos **no se pausan** (solo se informa cuándo vuelve a haber servicio) | P09 | Así está implementado |
| 12 | Mostrar el horario de Coordinación a la persona y al familiar (hoy dicen «en su horario de atención») | P09 | Sin cambio; el horario solo lo ve Coordinación |

### C. Privacidad y datos

| # | Qué falta decidir | Origen | Estado hoy |
|---|-------------------|--------|------------|
| 13 | **Hallazgo 4**: `docs/02` dice que no se guardan rasgos inferidos sin confirmar, pero la ficha guarda los `propuesto` para que el familiar los revise. ¿Se guardan como propuesta borrable o no se guardan? | P04 | Pospuesto: la semilla trae rasgos propuestos; «Generar propuesta de ficha» está deshabilitado (P09) |
| 14 | Conservación de los datos (`docs/02` §3) y qué pasa con el historial si la persona fallece: baja con documento oficial, borrado en 30 días o resumen a un familiar, revisión con la ley de protección de datos vigente | `docs/02` §3, `docs/06` §B.2 🔎 | El mecanismo lo decidió el equipo el 26/11 (§2); falta la revisión legal de los plazos y construirlo (P21) |
| 15 | Para producción: cifrado en reposo (nombres, apodos, teléfonos, domicilio), PostgreSQL gestionado e IA con retención cero por contrato (la voz va en nuestra máquina con GPU, `docs/06` §C.2) | P04, `docs/06` §C.2 🔎 | Fuera del prototipo (`docs/ARQUITECTURA.md` §4) |

### D. Lenguaje y pantallas

| # | Qué falta decidir | Origen | Estado hoy |
|---|-------------------|--------|------------|
| 16 | El texto fijo de cierre («Guardé solo cómo se sintió hoy…») presenta la emoción como hecho | P06 | Sin cambio: está aprobado en `docs/04` §4 |
| 17 | «La plática le ayudó en N de M» supone que la plática causó la mejoría | P08 | Sin cambio: aprobado en `docs/04` y `docs/02` |
| 18 | El texto auxiliar de las vistas del familiar, Coordinación y Panel es de 16 pt (el texto base es de 18): ¿sube a 18? | P10 (A-3) | Cumple `docs/04` §6; pendiente de decidir |
| 19 | Los motivos de la bitácora del Panel muestran identificadores («Venció el plazo de F-ANA»): ¿traducirlos a nombres? | P09 | Sin cambio |

### E. Demo y entrega

| # | Qué falta | Origen | Estado hoy |
|---|-----------|--------|------------|
| 20 | **Cronometrar la demo** con una persona (meta: 8 a 10 min; Escenario 2 en menos de 3 min) | P09 | No medido; el Escenario 2 son 21 toques y 2 textos |
| 21 | Probar en un **teléfono real**: Expo Go, la vibración del botón de crisis, «reducir movimiento» y la voz en español | P07, P11 | Solo probado en Chromium y con simulacros |
| 22 | ¿Hace falta un APK para la defensa? (README §3 propone EAS Build) | P01 | No se ha generado ni probado |
| 23 | Citar la fuente oficial de la Línea de la Vida (800 911 2000) y decidir si se incluye la Línea Plateada (55 5533 5533) | `docs/06` §D 🔎 | Pendiente de citar |

### F. Técnicos menores (no requieren al docente)

| # | Qué falta | Origen | Estado hoy |
|---|-----------|--------|------------|
| 24 | `npm audit`: avisos moderados de `minimatch` | P01 | 3 en dependencias de producción y 22 con las de desarrollo (23/11); no se aplica `--force` porque baja versiones de Expo |
| 25 | La página web dice «You need to enable JavaScript to run this app.» en inglés (solo se ve sin JavaScript) | P01 | Sin traducir (no hay `app/public/index.html`) |
| 26 | ESLint no está configurado | P01 | Sin configurar; se usan `tsc`, las pruebas y `check_lenguaje` |
| 27 | Revisar de vez en cuando las frases de «agrega a…» del clasificador | P07 | Mantenimiento |
| 28 | Reconocimiento de voz real | P06, P07 | En curso en P15: Whisper large-v3-turbo en un servicio de voz propio (`docs/08` §8) |

### G. IA y voz (P14 y P15, desde el 24/11)

| # | Qué falta decidir | Origen | Estado hoy |
|---|-------------------|--------|------------|
| 29 | Revisión humana de las respuestas de Cochi de la evaluación de P14 (reporte en `api/tests/eval/reportes/`) | P14 paso 0 | En curso; la combinación B se usa como supuesto mientras tanto |
| 32 | Dónde correr el servicio de voz en el piloto (GPU rentada todo el día, solo en horario o sin servidor) y si hay GPU en regiones de México | P15 | Equipo (26/11): local con la GPU del equipo al inicio y después una máquina con GPU en la nube (IaaS), por privacidad (`docs/06` §C.2). Falta confirmar si las regiones de Querétaro (AWS, Google, Azure) tienen GPU y a qué precio |
| 33 | Rediseño de la pantalla de la persona mayor: hoy está saturada y tapa las respuestas de Cochi y el botón «Toque y hable» | Prueba en el celular, 24/11 | Después de P15 |
| 35 | La transcripción en el celular «no es muy precisa» con voces reales: revisar con las grabaciones del equipo (`data/grabaciones/whisper/comparacion.md`) y decidir si se ajusta (palabras de la región en el prompt inicial de Whisper, otro tamaño de modelo) | Prueba en el celular, 26/11 | Las frases sintéticas del evaluador salen 33/33; con voces reales falta medir |

### H. Notas de la prueba en el celular del 26/11 (#37, #39 y #40, para P19)

| # | Qué se pidió | Qué hay que cuidar |
|---|--------------|--------------------|
| 37 | Cuando la plática se sensibiliza, las preguntas se oyen repetitivas. Propuesta del equipo: no preguntar directo por suicidio o hacerse daño de entrada; tras unos 3 turnos con señales claras, preguntar de forma gradual («¿Se ha sentido mal estos días? ¿De ánimo o del cuerpo?», luego «Ya veo… cuénteme más, ¿qué ha sentido?») | La pregunta directa es una regla aprobada en P13 (preguntar no aumenta el riesgo, Blades et al., 2018); cambiarla, con especialistas (#1, #2). Las frases van de usted. «¿Aviso a un familiar?» choca con la regla 5c (Cochi no ofrece avisar); en crisis el aviso ya sale por el permiso `aviso_en_crisis`; **decidido el 27/11 (§2), se construye en P19; queda validar con especialistas** |
| 39 | La app se siente de prueba: la vista de la persona mayor, más simple; la del familiar, más moderna (sin exagerar), con un menú hacia un panel del familiar con la descripción de los eventos de la persona | Accesibilidad (regla 9) y leyenda fija (regla 8) en las vistas con señales; los eventos, sin texto de pláticas; **decidido el 27/11 (§2), se construye en P19** |
| 40 | Panel del familiar: al menos 3 gráficas, más moderno, elementos menos grandes, muy interactivo | Lenguaje (regla 7): nada de puntajes, escalas ni semáforos; señales descriptivas con su confianza y la leyenda «Resultado experimental»; **decidido el 27/11 (§2), se construye en P19** |

### I. Notas de la prueba en el celular del 28/11 (APK 0.2.0; decididas el 28/11, se construyen en P20)

| # | Qué se pidió | Qué hay que cuidar |
|---|--------------|--------------------|
| 41 | La hora de los medicamentos debe poder escribirse a mano, sin depender de los botones «+ 1 hora», «+ 15 min» | Que la hora escrita se revise (00:00 a 23:59) y diga qué corregir debajo del campo, como en #38; el campo con su etiqueta y ≥ 56 dp (regla 9). **Se ven las dos opciones** (decisión del usuario, 28/11): escribir la hora y los botones «− 1 hora», «+ 15 min»; mientras tanto, «− 15 min» se queda como está (lectura de lenguaje de P19, fila 4). **Se construye en P20** |
| 42 | Sigue sin poder agregarse un contacto nuevo a los familiares: el formato del teléfono no responde. Que sean solo 10 dígitos, sin espacios | Hoy el formato es `+52 55 0000 00xx` (regla 10): pedir los 10 dígitos y que la app agregue el +52 al guardar; teclado numérico; datos ficticios en la demo. **Se construye en P20**: lo guardado sigue como `+52 55 0000 0441` |
| 43 | Al tocar una caja de texto, el teclado sube pero tapa lo que se escribe. La caja debe subir con el teclado, como en WhatsApp | Todas las pantallas con campos (plática, alta, contactos, ficha, medicamentos, servidor); revisar en el teléfono, no solo en el navegador. **Se construye en P20** con `react-native-keyboard-controller` dentro de `Pantalla` |
| 44 | Aún no se pueden agregar rasgos a «Así me gusta platicar» | Los rasgos entran solo con la confirmación de la persona (regla 5c, `docs/09` §3); relación con #13 (rasgos propuestos). **Decidido el 28/11, se construye en P20**: la persona escribe el rasgo y queda confirmado; el familiar principal lo propone y solo llega a Cochi con el «Sí» de ella (casos 17 y 18 de `docs/03`) |
| 45 | El aviso del medicamento puede llegar unos minutos tarde porque no se pide el permiso de alarmas exactas (`SCHEDULE_EXACT_ALARM`) | Pedirlo agrega un paso en Ajustes del teléfono para la persona mayor; decidir si vale la pena con el equipo. **Decidido el 28/11: se queda como está** (en la prueba sonó); en la fila 21 de `docs/INSTALAR_APK.md` se anota cuánto tarda y se revisa en P21. **Prueba del 28/11 (APK 0.3.0): sonó a la hora exacta, sin retraso**; queda volver a medirlo con el teléfono ahorrando batería |

### J. Cuentas y modo real (P21) 🔎

| # | Qué falta decidir o validar | Qué hay que cuidar |
|---|------------------------------|--------------------|
| 46 | **Aviso de privacidad**: hoy es un borrador escrito por Claude (`docs/aviso_privacidad_borrador.md`, copia en `entregas/`), sin revisión legal | Responsable del tratamiento, domicilio y medio de contacto reales; finalidades; datos sensibles (señales emocionales); derechos ARCO; transferencias (la IA, solo con contrato de cero retención). Ninguna persona real usa el modo real antes de esta revisión |
| 47 | Si aceptar el aviso y los permisos dentro de la app cuenta como **consentimiento expreso y por escrito** para datos sensibles (LFPDPPP, DOF 20/03/2025) | Hoy: un «Acepto» por versión, con fecha (`AceptacionAviso`) y los permisos uno por uno con Cochi. Revisar si hace falta firma electrónica u otro medio |
| 48 | Que el **principal cambie el PIN** de la persona (mientras no hay correo real) | Queda registrado y Cochi lo dice una vez; en P23 se suma el enlace al correo ligado. Revisar si basta o si además debe confirmarlo la persona |
| 49 | **HTTP en la red local**: el PIN y las contraseñas viajan sin cifrar hasta tener HTTPS | Aceptable solo en una red de confianza y con datos ficticios; HTTPS con el despliegue (P23 o después) |
| 50 | **Teléfono sin verificar** al registrarse: alguien podría registrar el teléfono de otra persona y ocuparlo | Revisión de seguridad de P21. Verificar el teléfono (SMS) o el correo con el servicio de P23 |
| 51 | **Bloqueo por intentos como molestia**: quien sepa el teléfono de la persona puede bloquear su entrada (5 min, 10 min, 1 h); y 10 códigos equivocados bloquean todas las invitaciones unos minutos | Revisión de seguridad de P21. Sus sesiones abiertas siguen. Con el despliegue: límite por dirección de red además de por cuenta |
| 52 | **Probar un mismo PIN en muchas cuentas**: el bloqueo es por cuenta | Revisión de seguridad de P21. Con el despliegue: límite por dirección de red y avisos de intentos raros |

### K. Notas de la prueba en el celular del 28/11 (APK 0.4.0, modo real; decididas el 28/11, se construyen en P22)

| # | Qué se pidió u observó | Qué hay que cuidar |
|---|------------------------|--------------------|
| 53 | Las alertas tardan un poco más en verse | En modo real los plazos se revisan cada minuto y la app consulta cada 30 s; también puede ser la red. Medir; los avisos push son de P23. **P22**: refresco cada 15 s en Alertas y Panel y actualizar deslizando (#56); push en P23 |
| 54 | En la plática se pidió avisar a Violeta para que llamara a su papá, y en el panel de Violeta nunca apareció | Revisar con la bitácora: si Violeta ya estaba autorizada (un contacto sin autorizar no recibe alertas), si el nombre coincidió (caso A/B/C de `docs/09` §1) y si se creó la R1. Prueba que lo reproduzca antes de corregir. **P22**: primero se reproduce con una prueba; si no era error, Cochi lo dice en la plática |
| 55 | En «Mi familia» de la persona mayor, en cada familiar: un botón para llamarle y otro para pedirle que llame | «Llamar» abre el marcador (como SOS, la app no llama sola); «Pedir que me llame» es una R1 por petición suya (regla 5c); solo con familiares autorizados. **Decidido el 28/11, P22**: «Pedir que me llame» crea la misma R1 nivel 1 que pedirlo en la plática (docs/03 caso 25) |
| 56 | Actualizar deslizando hacia abajo en todas las vistas, como un feed, para ver alertas y datos al momento | Sin cambiar qué ve cada rol; con el refresco cada 30 s que ya existe. **P22**, en `Pantalla` |
| 57 | Teléfonos: quitar el «+52» y aceptar cualquier celular de 10 dígitos, por ahora | Choca con la regla 10 (solo datos ficticios): decidir con el equipo si se relaja y cómo se protege (#46, #49). Afecta el registro, los contactos y lo que ve Coordinación. **Decidido el 28/11, P22**: cualquier celular de 10 dígitos, sin «+52»; correos siguen `@ejemplo.com`; la semilla y las pruebas, ficticias; excepción escrita en CLAUDE.md regla 10 |
| 58 | Después del aviso de crisis, Cochi solo repite esa respuesta: que siga con frases de la plática sensible o con una sección de crisis de unas 10 frases o técnicas para acompañar y calmar (después del aviso y de la Línea de la Vida) | Investigar técnicas reconocidas (primeros auxilios psicológicos, respiración, anclaje) y citarlas; sin preguntar por métodos ni pedir que maneje objetos (regla 5b); validar con especialistas (#1, #2). **Decidido el 28/11, P22**: 10 frases citadas en `docs/08` §4 (regla 10), una por turno sin repetirse, también en nivel inminente; la guía de seguridad se repite solo cuando el léxico vuelve a detectar crisis (regla 8). Provisionales hasta validarlas con especialistas |

### L. Seguimiento técnico (P22)

| # | Qué falta | Qué hay que cuidar |
|---|-----------|--------------------|
| 60 | El **aviso de privacidad** debe nombrar a Google (Firebase, avisos push) y al servicio de correo como encargados, con lo que reciben (identificador del teléfono y texto fijo; correo con un código) | Antes de cualquier persona real (#46) |
| 61 | Un **Gmail personal** sirve para pruebas (unos 500 correos al día); para el piloto, correo empresarial o servicio de correo con su contrato de datos | Solo cambia `api/.env` |
| 59 | Una prueba de la app falló una vez el 28/11 y pasó en las dos corridas siguientes (330/330); no se pudo identificar cuál | Si vuelve a pasar, anotar el nombre de la prueba y revisar si depende del tiempo (refrescos de 15 s, temporizadores) |

### M. Decisiones de implementación de P23 (paso B, 29/11; **aprobadas por el usuario el 29/11**)

| # | Qué se decidió al construir | Por qué |
|---|-----------------------------|---------|
| 62 | El código de «Olvidé mi PIN» llega al cuidador que la registró **solo si ella lo autorizó**; si no, al familiar principal; sin familiares autorizados, a nadie (la respuesta es la misma) | Si ella le dijo que no al cuidador, mandarle el código le daría su cuenta (regla 5c) |
| 63 | Los correos (invitación, recuperación, prueba) **no llevan nombres**: ni de la persona, ni de quien invita, ni de quien recibe | Al servicio de correo solo va el código (#60); el detalle se ve en la app |
| 64 | A un correo ficticio `@ejemplo.com` **nunca** se le manda por un servidor real (Gmail); solo al buzón de pruebas (Mailpit) | `ejemplo.com` es un dominio de alguien más: los correos de la semilla y de las pruebas no deben salir |
| 65 | Código de recuperación de **8 dígitos** (como el PIN, en el teclado de números), ⚙ 3 intentos, ⚙ 30 min y ⚙ **3 códigos por hora** por cuenta; pedir otro anula el anterior | Con esos límites, adivinarlo es de 9 en 100 millones por hora |
| 66 | El teléfono para avisos queda ligado a la **sesión** (`AparatoAviso.sesion_id`): al cerrarla se borra; el mismo teléfono con otra cuenta cambia de dueño; ⚙ 5 por cuenta. La alerta guarda a quién ya se le mandó el aviso (`Alerta.avisados_push`) para no repetirlo | docs/03 caso 28; que un teléfono prestado no siga recibiendo avisos de otra cuenta |
| 67 | Cuando el PIN se pone con el código, Cochi dice: «Le cuento que su PIN se cambió el {fecha}, con un código que llegó por correo. Si no fue usted, avísele a su familia.» | Igual que cuando lo cambia el principal (caso 22), para que nada pase a sus espaldas. Texto aprobado en /revisar-lenguaje (29/11) |

### N. Notas de la prueba en el celular del 29/11 (APK 0.6.0, modo real; **aprobadas por el usuario el 29/11 con las propuestas recomendadas**, se construyen en P23)

Revisado contra la bitácora del servidor y la base del modo real (solo lectura) el 29/11. En #70 y #71 quedó la propuesta **recomendada**, no la alternativa.

| # | Qué se observó | Qué pasó | Propuesta |
|---|----------------|----------|-----------|
| 68 | El aviso push «tarda mucho o nunca llega» | Un solo teléfono pasó por cinco cuentas (Violeta, la persona, Coordinación, Max, Violeta, Max). Al cerrar sesión se borra ese teléfono (#66) y el aviso va solo a quien tenga la sesión abierta **en el momento** de la transición; cada quien recibe un solo aviso por alerta. Ejemplo: la alerta R1 de las 23:15 se creó mientras la persona tenía la sesión en ese teléfono, así que Violeta no tenía teléfono registrado. El servidor no deja rastro de los envíos (el registro va a un nivel que uvicorn no muestra) y hubo errores 500 al registrar el teléfono: dos registros simultáneos del mismo token chocaban (uno sí quedaba) | Técnico, sin cambiar reglas: (a) el servidor muestra cada envío **sin nombres ni tokens**: cuántos, cuánto tardó desde la transición y el código de error de Firebase; (b) registrar el mismo token dos veces a la vez ya no da 500; (c) para probar: el familiar se queda con su sesión abierta en **un** teléfono y la persona platica en **otro** teléfono o en la web. Si aun así tarda, revisar el ahorro de batería del teléfono («sin restricciones» para la app): algunas marcas no entregan avisos a una app cerrada a la fuerza |
| 69 | Violeta «rechazó» una alerta y no pasó a otro familiar | Alerta 3 (R4 alta): el contacto para momentos difíciles de la persona es **Coordinación**, así que fue directo a Coordinación (`docs/01` §3). Violeta y Max la veían porque la persona pidió «avísele a…». «No puedo atender» solo lo tiene el responsable (Coordinación), así que a Violeta solo le aparecían Llamé, Visité y Descarté. Usó **Descarté** con el motivo «No puedo», y Descartada es final | (a) «Descarté» pide confirmación: «Descartar cierra el aviso y ya no pasa a nadie más.» (texto a /revisar-lenguaje); (b) «No puedo atender» aparece también a quien la recibió sin ser responsable: queda en solo lectura para él y no cambia al responsable |
| 70 | «Si no se atiende, la alerta debe escalar» | Con Coordinación como contacto para momentos difíciles, la R4 alta se queda con Coordinación sin plazo: ya no pasa a nadie. `docs/08` §4 dice «primero el contacto para momentos difíciles; después sigue la jerarquía», y `docs/01` §3 dice «va directo a Coordinación como en sin familiares»: los dos documentos no coinciden | **Recomendada**: si Coordinación (como contacto difícil) no confirma contacto en su plazo (⚙ 1.5 h), la alerta pasa al principal y sigue la jerarquía; Coordinación la sigue viendo y puede actuar. Una flecha nueva en `docs/01` §5 (`Pendiente de seguimiento humano` → `Sin respuesta`, responsable := orden 1), sin estados nuevos. Alternativa: dejarlo como está (respeta que ella eligió a Coordinación; la familia solo por «avísele a…») |
| 71 | Un familiar que se da de alta después de la alerta no la ve | Max se dio de alta 8 min después de la alerta 3 y no la vio hasta que la persona pidió «avísele a Max». Hoy un alterno ve una alerta **cuando le llega** (escalamiento, «avísele a…» o R4 inminente), sin importar cuándo se dio de alta: la cadena se calcula en cada momento, y si la alerta le escala, la recibe (comprobado). Lo que no vio es porque no le había llegado (y en la alerta 3, por #70, nunca le iba a llegar) | **Recomendada**: dejar la regla de `docs/03` (el alterno ve lo que le llega) y resolver el caso con #70. Alternativa: al autorizarlo, recibe en ese momento las alertas **abiertas** (las ve y puede actuar, con aviso push, sin cambiar al responsable); las ya cerradas no. Esto le daría más que a un alterno dado de alta antes, salvo que la regla cambie para todos |
| 72 | En la configuración inicial solo aparecen «Nadie por ahora» y Coordinación como contacto para momentos difíciles | En modo real ese paso va antes de que la persona autorice a su familia (Cochi se lo pregunta después, en la plática); solo se pueden elegir familiares autorizados | **Opción A (aprobada el 29/11)**: al autorizar a un familiar, si su contacto es «Nadie» o Coordinación, Cochi le pregunta una vez si quiere que sea su contacto para momentos difíciles (cambia solo con su «Sí», regla 5c); y en la configuración inicial, una nota de que su familia aparecerá ahí cuando la autorice y puede cambiarlo en Ajustes → Permisos |

### O. Respuestas del usuario del 29/11 (documento «Decisiones pendientes — Corazón Chilango»)

Siguen **abiertas** solo las que necesitan especialistas, revisión legal u otra persona: A (#1–#8), #9, #14, #15, #20,
#24, #29 y #46; #18 y #26 esperan una explicación (se dio en el chat del 29/11). El resto quedó así:

| # | Decisión | Respuesta del usuario | Qué sigue |
|---|----------|-----------------------|-----------|
| 10 | Aprobada | Los nombres de los niveles deben aparecer en la app como un recurso práctico para que el familiar o cuidador tenga una idea de la gravedad | Construir: explicación de los cuatro niveles en la vista del familiar |
| 11 | Aprobada | — | Fuera de horario los plazos no se pausan (sin cambio) |
| 12 | Aprobada | Como respeto a los derechos laborales del equipo de Coordinación | Construir: mostrar el horario de Coordinación a la persona y al familiar |
| 13 | Con cambios | Sí se guardan los rasgos propuestos, pero antes un aviso explícito de los riesgos que confirme que se tratan con el mayor anonimato posible; buscar y aplicar cifrado también para los rasgos | Construir: aviso antes de proponer rasgos y cifrado de los rasgos en la base (relación con #15) |
| 16 | Aprobada | — | El cierre «Guardé solo cómo se sintió hoy…» se queda |
| 17 | Con cambios | Incluir un aviso de que el resultado es una inferencia y no un hecho clínico | Construir: aviso junto a «La plática le ayudó en N de M» (texto a /revisar-lenguaje) |
| 19 | Con cambios | Sí incluir nombres | Construir: la bitácora del Panel con nombres en lugar de identificadores |
| 21 | Cerrada | Ya se probó con el APK | — |
| 22 | Cerrada | El APK seguramente se incluya en la exposición o defensa | — |
| 23 | Aprobada | Citar la Línea de la Vida; también incluir el número de la policía de Coyoacán | Construir: citar la fuente oficial y agregar el número de la policía de Coyoacán con su fuente oficial |
| 25 | Cerrada | No es problema por ahora | — |
| 27 | Pendiente | Se debe ampliar el léxico para mejor reconocimiento | Mantenimiento: ampliar el léxico del clasificador con casos medidos |
| 28 | Cerrada | Ya se usa Whisper | — |
| 32 | Pendiente | En el piloto corre por omisión en la GPU; si no está disponible, en el procesador | **Respondida en P24 (29/11)**: Azure Mexico Central (Querétaro) tiene GPU A10 en porciones (NV12ads A10 v5, US$1.002/h, alcanza para Whisper), pero no T4 (la más cercana, NC4as T4 v3 en Texas, US$0.631/h); fuente: API oficial de precios de Azure, `docs/10_seccion_SIE.md` §5 |
| 33 | Con cambios | El espacio sigue siendo insuficiente: quitar el botón SOS de arriba y poner el logo y el nombre «Corazón Chilango». **29/11: el SOS se queda como está, pero se reduce el tamaño de todo ese bloque** (no solo el botón) | P25: encabezado más compacto con el logo (`docs/Recursos/logo_corazon-chilango.jpeg`, recortado) |
| 35 | Cerrada | Funciona mejor; conviene pensar en proveedores o mejores modelos de transcripción | Idea a futuro, sin fase |
| 47 | Con cambios | No basta el «Acepto»: después debe constar la firma electrónica, con una conversación sobre el manejo de esas firmas | Conversación del equipo sobre firma electrónica antes de construir. Dato para esa conversación (P24): el art. 8 de la LFPDPPP pide para datos sensibles consentimiento expreso y por escrito «a través de su firma autógrafa, firma electrónica, o cualquier mecanismo de autenticación que al efecto se establezca» (`docs/10_seccion_SIE.md` §6) |
| 48 | Aprobada | Solo el principal por ahora | Sin cambio |
| 49 | Rechazada | Que viajen cifradas: usar un método seguro | Construir: HTTPS también en la red local (certificado para la API y la app) |
| 50 | Con cambios | Si es posible, las dos opciones: «Verificar con correo» y «Verificar con SMS» | Construir verificar con correo (ya hay correo); SMS necesita un proveedor y su contrato de datos |
| 51 | Aprobada | — | Límite por dirección de red con el despliegue |
| 52 | Aprobada | — | Límite por dirección de red y avisos con el despliegue |
| 59 | Aprobada | — | Si vuelve a fallar, anotar cuál |
| 60 | Aprobada | — | El aviso de privacidad nombra a Google y al servicio de correo (junto con #46) |
| 61 | Aprobada | El correo es personal, pero ya pertenece exclusivamente a Corazón Chilango | Sin cambio para pruebas |

### P. Decisiones de P24 (retroalimentación docente; **aprobadas por el usuario el 29/11**)

| # | Qué se decidió | Por qué |
|---|----------------|---------|
| 73 | Si al agregar un contacto su teléfono ya existe, se reutiliza el contacto y solo se crea el vínculo; el familiar lo **acepta** en su app («{persona} lo agregó como contacto»). A quien lo agrega se le responde igual exista o no. Nombre y correo son del contacto; parentesco y apodos, de cada vínculo | Pieza 3 del docente: cada contacto existe una sola vez y la jerarquía no avisa dos veces a la misma persona. Que el familiar acepte cuida su consentimiento; la misma respuesta no revela quién usa la app |
| 74 | El teléfono del contacto lo cambia el propio familiar desde Cuenta; el principal, solo mientras ese contacto no tenga cuenta. El cambio queda registrado | El docente propone que lo cambie el principal, pero un contacto compartido entre dos personas mayores no debe poder cambiarlo el principal de una sola |
| 75 | Los tres indicadores los ve Coordinación, agregados y sin nombres, solo de personas con permiso de aviso a Coordinación; con menos de 5 alertas dicen «Aún hay pocas alertas para calcularlo» | Con pocas alertas, una cifra podría señalar a una persona |
| 76 | Los precios de la pieza 5 los busca Claude en las páginas oficiales, con fecha de consulta, y el equipo los revisa | El docente pide precios de las páginas oficiales con fecha |

## 2. Ya resueltas

| Decisión | Origen | Cómo se resolvió | Dónde |
|----------|--------|------------------|-------|
| Si se cumple una regla y la persona no tiene familiares | P03 | Equipo (18/11 y 19/11): desde el nivel 3 va directo a Coordinación (con su consentimiento); los niveles 1 y 2 no crean alerta | `docs/01`, `CAMBIOS_v2` |
| La R3 se crea a la hora de la revisión del reloj | P03 | Aceptado por el equipo | `servicios/reloj.py` |
| Los choques del paquete v2 con las decisiones del 18/11 | Integración v2 | El equipo los decidió el 19/11 | `CAMBIOS_v2` §Integración (tabla con quién decidió cada uno) |
| Coincidencia del clasificador y la palabra «gusto» en dos señales | P00 | Coincidencia desde el inicio de la palabra y sin acentos; «a gusto» es tranquilidad y «qué gusto» o «me da gusto», alegría | `domain/clasificador.py`, `lexico_clasificador.json` (P04) |
| Estado del vínculo al rechazar una solicitud | P00 | Queda `revocado`, como se propuso | `domain/vinculos.py` (P05), con prueba |
| «Solicitar apoyo humano» | P05 | Equipo: va solo a Coordinación | P08 |
| Que Cochi confirme por voz los rasgos de la ficha | P05, P06 | Cochi pregunta lo pendiente; la persona también confirma en «Así me gusta platicar» | P07 |
| Conservar o borrar el historial al dejar de compartir | P06 | Se pregunta al revocar; «Borrar mi historial» en Ajustes, en dos pasos | P07 |
| Trato al familiar | P06 | Equipo: de usted en toda la app | P08 |
| Horario de Coordinación | P00, P06, P08 | Equipo: lunes a viernes 9:00–18:00, sábados 10:00–15:00, domingo sin servicio | P09 (`docs/06` §A) |
| Activar la cuenta de un contacto desde la app | P08 | Enlaces de activación en el Panel de demo | P09 |
| «Generar propuesta de ficha» | P09 | Equipo: visible y deshabilitado hasta resolver el hallazgo 4 | P09 |
| La voz de Cochi y los proveedores de red | P10 | Equipo: solo voces del propio aparato | P10 (`app/src/voz/voz.ts`) |
| La base de datos vacía en un arranque nuevo | P11 | Equipo: se queda así; «Reiniciar datos» es el primer paso de la demo | P11 (`docs/MANUAL_DEMO.md`) |
| Modelo de IA para Cochi y el clasificador | P14 paso 0 | Equipo (24/11): combinación B, Cochi con Claude Sonnet 5.5 y clasificador con Claude Haiku 5.5; provisional hasta la revisión humana (#29) | `docs/08` §6, `BITACORA.md` |
| La «posible crisis» del clasificador con IA | P14 paso 0 | Equipo (24/11): sensibiliza el léxico y activa la pregunta directa, sin crear alerta | `docs/08` §2, `conversation/sesiones.py` |
| Frases indirectas de crisis con la IA prendida (#36) | P16 paso C | Equipo (26/11), con la medición de `eval_parafrasis.py`: decisión C, una nueva «posible crisis» o `[CRISIS]` en una plática ya sensibilizada sube a `alta`. La paráfrasis propuesta se midió y casi no ayudaba (1/16). Pendiente aparte: ampliar el léxico con frases indirectas, con especialistas y un conjunto reservado (#1) | CLAUDE.md regla 5, `docs/01` R4, `docs/08` §2, `conversation/sesiones.py` |
| La marca `[CRISIS]` de Cochi con IA (#30) | P14 paso 0 | Equipo (25/11): el mismo trato que la «posible crisis»; no se muestra. Se implementa al integrar Cochi con IA (P14) | `docs/08` §2, `prompts/conversacion/cochi_sistema.md` |
| Reconocimiento de voz | P15 | Equipo (24/11): Whisper large-v3-turbo en un servicio de voz propio con GPU | `docs/08` §8 |
| Cómo termina la grabación | P15 | Equipo (24/11): al tocar el botón o tras unos 4 a 5 s de silencio (⚙ 4.5 s) | `docs/04` §3 |
| Voz de Cochi | P15 | Equipo (24/11): generada en el servidor, más humana que las voces del aparato (el modelo, en #31) | `docs/08` §8 |
| Memoria de la plática para la IA | P16 | Equipo (26/11): los últimos ⚙ 6 turnos de la plática en curso, seudonimizados, solo en memoria; se borran al terminar | `docs/08` §2, `docs/02` §1 |
| La IA en la app | P16 | Equipo (26/11): interruptor apagado por omisión; la defensa usa el guion | `docs/08` §6 |
| Tope de gasto en pruebas con la API real | P16 | Equipo (26/11): US$3.50 en total hasta conseguir más créditos | `docs/08` §2 |
| La voz de Cochi tarda en empezar con respuestas largas (#34) | Prueba en el celular, 26/11 | Propuesta del equipo, hecha en P16: por oraciones; la primera suena en 1.0 a 1.2 s en lugar de 3.2 a 5.0 s | `docs/08` §8, `app/src/voz/oraciones.ts` |
| Variedad del guion | P16 | Equipo (26/11): 8 variantes por señal | `prompts/P16_cochi_con_ia.md` |
| Orden de las fases siguientes | 26/11 | Equipo: P17 APK en la red local (con #38), P18 administración, P19 rediseño y preguntas de crisis graduales, P20 cuentas reales y modo real | `docs/07` |
| Fase de ajustes antes del modo real | 28/11 | Usuario: P20 ajustes del celular (#41–#45); las cuentas reales y el modo real pasan a P21 | `docs/07`, `prompts/P20_ajustes_del_celular.md` |
| Modelo de usuarios y registro (P21) | 28/11 | Usuario: un usuario por persona (no una sesión del principal con los demás dentro). Registro por la persona mayor (agrega a sus familiares) o por un familiar/cuidador (configura la cuenta, agrega a los demás y crea el PIN, ligado a su correo); la persona confirma permisos y autorizaciones en su primera entrada. PIN de 8 dígitos, se pide solo al cerrar sesión; la persona entra con su teléfono y su PIN; si lo olvida, el principal le pone otro (registrado, Cochi se lo dice). P21 cuentas y modo real, P22 avisos y baja | `docs/01` §9, `docs/03` casos 19–24, `prompts/P21_cuentas_y_modo_real.md` |
| IA en modo real (P21) | 28/11 | Usuario: no se bloquea sin contrato de cero retención; en pruebas solo hay datos ficticios y el lanzamiento usará otra cuenta de Claude, con ese contrato, antes de cualquier persona real | `docs/01` §9, `docs/08` |
| Fase de ajustes del modo real (P22) | 28/11 | Usuario: P22 son los ajustes #53–#58; avisos push, correo real y baja pasan a P23. Teléfonos: cualquier celular de 10 dígitos sin «+52» (correos `@ejemplo.com`). «Pedir que me llame» = R1 nivel 1. En crisis, también en nivel inminente rotan las frases de acompañamiento; la guía de seguridad se repite cuando el léxico detecta crisis | `docs/07`, `docs/08` §4, CLAUDE.md regla 10, `prompts/P22_ajustes_modo_real.md` |
| APK de P22 | 28/11 | Usuario: P22 cierra sin APK; el APK 0.5.0 y la prueba en el teléfono (actualizar deslizando, Mi familia, celular real, acompañamiento en crisis, el aviso por nombre) son lo primero de P23 | `docs/07` (P22 y P23) |
| Alcance de P23 y P24 | 28/11 | Usuario: P23 = prueba de P22 en el teléfono, avisos push y correo real; P24 = baja por fallecimiento. Push con Firebase (el equipo crea el proyecto con la guía `docs/CONFIGURAR_AVISOS_Y_CORREO.md`); correo con un Gmail personal para pruebas (después, uno empresarial o un servicio); se aceptan correos reales para probar con los del equipo (CLAUDE.md regla 10) | `docs/07`, `docs/01` §9, `prompts/P23_avisos_push_y_correo.md` |
| Error al agregar un familiar (#38) | Prueba en el celular, 26/11 | Resuelto en P17: la API solo acepta datos ficticios (`+52 55 0000 0xxx`, `@ejemplo.com`) y la app no decía cuál fallaba. Ahora el formulario revisa antes de enviar y avisa debajo de cada campo, y un 422 dice qué datos revisar | `FormularioFamiliar.tsx`, `permisos.ts`, `client.ts` |
| APK de P17 | 26/11 | Equipo: se compila en la computadora del equipo (Java y SDK de Android de Windows); paquete `mx.corazonchilango.app`; la dirección del servidor se escribe en la app | `prompts/P17_apk_red_local.md`, `docs/INSTALAR_APK.md` |
| Compilar el APK en Windows | P17 paso C (26/11) | La compilación falló por rutas de más de 260 caracteres (el ninja 1.10 del CMake 3.22.1 del SDK no las acepta aunque Windows las tenga activas). Se instaló CMake 3.31.6 en el SDK del equipo (ninja 1.12.1) y se compila en `C:\cca` | `tools/compilar_apk.ps1`, `docs/INSTALAR_APK.md` |
| Pantalla de control | P18 (antes P17) | Equipo (26/11): rol nuevo «Administración» con contraseña (solo su hash en la API); muestra el número de usuarios (personas mayores y familiares) y los interruptores se cambian desde ahí | `prompts/P18_pantalla_administracion.md` |
| Preguntas graduales (#37) | Prueba en el celular (26/11), plan de P19 | Equipo (27/11): tres pasos («¿Se ha sentido mal…?», «Ya veo. Cuénteme más…» y la pregunta directa al tercer turno sensible); sin «¿Aviso a un familiar?» (regla 5c) ni «¿Necesita atención?». Provisional hasta validarla con especialistas (#1, #2) | `docs/08` §4, `prompts/P19_rediseno_panel_y_medicamentos.md` |
| Rediseño y panel del familiar (#39, #40) | Prueba en el celular (26/11), plan de P19 | Equipo (27/11): «Platicar» más simple; «Resumen» pasa a «Panel» con cuatro gráficas (2 o 4 semanas) y «Eventos de {nombre}»; estilo del familiar más ligero con 16 pt y 56 dp | `docs/04` §3, `docs/02` |
| Alta de medicamentos | Pregunta del equipo (27/11) | Equipo: en P19; la persona los agrega y el familiar principal con el permiso `medicamentos` los propone para que ella confirme; aviso a la hora en el teléfono, con el nombre del medicamento (también en la pantalla bloqueada), solo en el APK | `docs/02`, `docs/03` casos 15 y 16, `docs/04` §3 |
| Pantalla de administración (P18) | Plan de P18 (26/11) | Equipo: la persona ve un aviso cuando Cochi usa IA; dos interruptores para todos, guardados en la base (una fila por cambio) y aplicados desde la siguiente plática; cifras de uso en la base por día real (`clock.ahora_real()`); el tope se compara con el total guardado desde P18 y se cambia en `api/.env`; contraseña temporal con su hash en `api/.env`; cada 3 intentos fallidos se espera 5 min, luego 10 y después 1 h | `prompts/P18_pantalla_administracion.md`, `docs/02`, `docs/03`, `docs/04` |
| Historial si la persona fallece (#14, mecanismo) | Retroalimentación docente | Equipo (26/11): la persona elige en la configuración inicial borrar (por omisión) o resumen a un familiar; el familiar tiene «Resumen por fallecimiento», habilitado solo después de 7 días sin platicar y nunca con «Pausa / estoy de viaje» activa; Coordinación verifica el acta sin guardar copia (solo quién y cuándo); el resumen lleva la señal de cada semana y la continuidad, nunca texto. Plazos de 30 días y 12 meses por revisar con asesoría legal | `docs/06` §B.2, `docs/01` §7, `docs/02` §3 |
| Infraestructura del piloto | Retroalimentación docente | Equipo (26/11): API y base como PaaS en una región de México; voz local y después IaaS con GPU; Claude como SaaS solo con contrato de cero retención | `docs/06` §C.2 |
| Modelo de la voz de Cochi (#31) | P15 | Equipo (25/11), tras escuchar 9 candidatos: Kokoro-82M, por calidad y rendimiento, con las dos voces («dora», mujer, por omisión; «alex», hombre) a elegir en Ajustes | `docs/08` §8, `voz/app/kokoro.py` |

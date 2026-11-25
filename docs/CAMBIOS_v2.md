# CAMBIOS v2 · Decisiones de los ejercicios de conversación con "Cochi"

Origen: 4 sesiones simuladas (plática tranquila, señales leves, señales confusas, crisis) y las decisiones del equipo
tomadas al revisarlas. Este archivo es el **índice de cambios**; el detalle vive en los docs numerados.

| # | Decisión | Dónde está el detalle | Fases / prompts afectados | Estado (19/11) |
|---|----------|-----------------------|---------------------------|--------|
| D1 | Nombre del asistente: **Cochi** (de Corazón Chilango) | `04` §4, guion | P04, P06, P07 | Implementado: API (guion de Cochi), `ASSISTANT_NAME` y configuración con Cochi (P06), plática con voz es-MX en la app (P07) |
| D2 | Clasificador con reglas de contexto: contraste "pero", negación con interrogativo, verbos de rutina excluidos, "inquieto" de doble sentido, diccionario regional (chilanguismos) | `08` §3, `lexico_clasificador.json`, `diccionario_regional.json` | P04 | Implementado en P04 |
| D3 | Tema `malestar_fisico`: solo para responder con empatía; **no se guarda** y baja un nivel la confianza de `tristeza` cuando la persona atribuye el ánimo al dolor | `01` §6, `02` | P04 | Implementado en P04 |
| D4 | Sub-señal `percepcion_de_carga` ("no quiero molestar", "nadie me necesita"): cuenta como `soledad` media para R2 y **sube la sensibilidad** del léxico de crisis el resto de la sesión | `01` §2, §6 | P03, P04 | Implementado en P04 (subseñal, soledad media, sensibilizador) |
| D5 | **R4 en dos niveles**: `alta` (ideación) y `inminente` (plan, medio a la mano, búsqueda de método o soledad + ideación). Léxico con patrones flexibles y sensibilizadores | `01` §2, `08` §4, `lexico_crisis.json` | P03, P04, P05, P09 | Implementado (dominio en P12; léxico en P04, 33/33 casos; por la API en P05, escenarios 6 y 9; en Coordinación, P09: R4 inminente arriba con contador de minutos) |
| D6 | **Protocolo de crisis**: el sistema toma el control (textos aprobados), Cochi no cierra la sesión, invita a **moverse a otro lugar** (no a manipular el objeto), pregunta solo "¿hay alguien con usted?/¿está a salvo?" (nunca el método), Línea de la Vida máx. 2 menciones + botón fijo, rechazo de cualquier pedido de métodos | `08` §4, guion | P04, P07 | Implementado: API en P04; en la app (P07) textos del guion, sin «Terminar plática» en crisis, la plática sigue y el botón se queda en Platicar |
| D7 | Sin marcado automático al 911. En `inminente`, si nadie responde en minutos, **Coordinación llama al 911** con el domicilio autorizado | `01` §3, `06` §A | P03, P05, P09 | Implementado: dominio y API (P05); UI de Coordinación en P09 (domicilio solo en nivel 4, «Registré llamada al 911» con confirmación, sin marcar sola) |
| D8 | **Botón de crisis**: ancho completo, fijo abajo, pulso lento (1.5–2 s, sin destellos), respeta "reducir movimiento", vibración única, texto "Hablar con alguien ahora" | `04` §3 | P07 | Implementado en P07: fijo abajo, pulso 1→1.06 en 1.75 s, sin animación con «reducir movimiento», una sola vibración al empezar la crisis, Línea de la Vida |
| D9 | **R1 inline**: si la petición trae familiar identificado + acción concreta, Cochi confirma en la misma respuesta; pregunta sí/no solo si es ambigua; si queda pendiente al despedirse, la repite; nunca pasa a la sesión siguiente | `01` §2 | P04 | Implementado en P04 (confirmación en la plática, solo aclara a quién, nunca ofrece); banner en la app en P07 |
| D10 | **Flujo de contactos** (casos A–E): buscar en CRM por nombre/apodo/parentesco; la persona mayor solo da de alta si no hay ningún familiar; si no coincide, solicitud al principal (**R5 · solicitud administrativa**); alta con correo + enlace de activación de un solo uso + apodos; el nuevo contacto entra **sin acceso** hasta que la persona lo confirme por voz | `09` §1–2, `03` | P02, P03, P04, P05, P08 | Modelo, dominio, apodos y endpoints implementados en P05 (alta, enlace simulado, activación, autorización por voz); caso C (alta del primer familiar) en la configuración inicial de la app (P06); Contactos del principal en P08 (lista en orden, alta con correo y apodos, atender la R5 desde la alerta); enlace de activación simulado en el Panel de demo con «Activar y entrar como…» (P09) |
| D11 | **Ficha de conversación** (no "de personalidad"): la IA propone en la primera sesión y en revisión semanal, el familiar principal revisa/edita, la persona confirma por voz; nunca altera R1/R4; preferencia "espera mi confirmación" | `09` §3 | P02, P05, P07, P08 | API en P05 con los rasgos de la semilla (ver, editar, confirmar, rechazar, borrar); formulario inicial (nombre, trato, temas) en P06; propuesta de la IA pospuesta (hallazgo 4); «Así me gusta platicar» en P07 (Cochi pregunta lo pendiente, la persona borra lo confirmado); ficha del principal en P08 (editar, descartar lo propuesto); «Generar propuesta de ficha» en el Panel, deshabilitado hasta resolver el hallazgo 4 (decisión del equipo, P09) |
| D12 | **Línea base personal** (comparar a la persona consigo misma tras ~14 días) en lugar de etiquetas | `09` §4 | P05 (MIS) | Implementado: `/mis/linea-base` en P05; «Comparado con su semana habitual» en el Resumen del familiar (P08) |
| D13 | **Consentimiento informado en la configuración inicial**: excepción de R4, contacto para momentos difíciles, domicilio de emergencia (solo para Coordinación en `inminente`) | `01` §1, `02`, `03` | P02, P06 | Implementado: API (contacto para momentos difíciles, domicilio, formulario de la ficha, «no» registrado) y configuración inicial con Cochi en la app (P06); Doña Chelo (P-0044) en su primer uso |
| D14 | Señal de **apertura y cierre** por sesión (sin texto) para ver si la plática ayudó | `02`, `01` §1 | P02, P04, P05 | Se guarda desde P04; `/mis/evolucion` en P05; «La plática le ayudó en N de M» en el Resumen del familiar (P08) |
| D15 | **Arquitectura de IA**: la IA conversa, las reglas deciden; 4 capas (determinista → clasificador IA con JSON → conversación IA solo en modo normal → filtro de salida); `posible_crisis` del modelo es segunda red (desde el 24/11 sensibiliza el léxico y activa la pregunta directa, sin subir el nivel; ver `BITACORA.md`) | `08` §1–2 | P04 | Capas 1–4 con palabras clave y guion implementadas; IA preparada con seudonimización (sin llamadas reales) |
| D16 | **Conjunto de evaluación** de conversación a partir de los 4 ejercicios, con metas de sensibilidad R4 | `08` §5, `data/eval/casos_conversacion.json` | P13 (nuevo) | Implementado en P13 (R4 estricta 33/33; clasificador medido; comportamiento 41 verificaciones) |

## Cosas que NO cambian
- Estados válidos de la alerta (los 8). R5 y `inminente` usan los mismos estados.
- Privacidad: ningún texto de conversación se guarda. La ficha de conversación guarda **frases que la persona aprobó**, no fragmentos de sus pláticas.
- La demo de la defensa sigue siendo con guion determinista; el modo IA es opcional y se declara.

## Validación pendiente con especialistas (marcar en la defensa)
Léxico de crisis y sus patrones · textos del protocolo de crisis · "moverse a otro lugar" como indicación · metas de evaluación · diccionario regional · guía de Coordinación en R4 inminente ("Si al vencer el plazo nadie ha confirmado contacto…") y la explicación de "Pendiente de seguimiento humano" en R4 inminente (P09).

## Integración con las decisiones del 18/11 (2026-11-19)

El paquete v2 se escribió sobre el kit original, **antes** de las decisiones del 18/11 (niveles 1–3, jerarquía por
`orden`, moda, banner discreto, textos dictados por el equipo). Por eso **no** se copió encima como indicaba
`INSTALAR_v2.md` (habría revertido esas decisiones): se integró a mano. El equipo resolvió los choques así:

| Tema | v2 decía | Quedó así | Quién decidió |
|------|----------|-----------|---------------|
| Niveles R4 y R5 (D5, D10) | Prioridades normal / informativa / alta (2 h) / inminente (15 min); R5 72 h | Se conservan los niveles 1–3 (24 h / 6 h / 1.5 h, 1 h menos por salto). R4 alta = **nivel 3**; R4 inminente = **nivel 4** (15 min). R5 va **aparte**: no cuenta como la alerta abierta de bienestar, plazo 72 h | Equipo, 19/11 |
| R4 inminente (D5, D7) | Aviso simultáneo; nueva flecha `Nueva → Pendiente` | Aviso simultáneo y Coordinación responsable desde el inicio, pero **sin flecha nueva**: `Nueva → Notificada → Sin respuesta → Pendiente` en el mismo momento (como "sin familiares") | Equipo, 19/11 (sin estado nuevo) |
| R4 alta: a quién (D5) | Contacto para momentos difíciles | Primero el contacto para momentos difíciles; después sigue la jerarquía. Si ya había una alerta abierta, R4 alta la sube a nivel 3 y se queda con quien la tiene | Equipo, 19/11 |
| Transparencia en crisis (D6) | Cochi dice "voy a avisar a…" | **En crisis** Cochi lo dice (protocolo); **fuera de crisis**, banner discreto (18/11) | Equipo, 19/11 |
| R1 (D9) | Confirma inline; pregunta si es ambiguo; repite al despedirse; con soledad ofrece avisar | Confirma inline **+ banner**; solo pregunta para **aclarar a quién**; **nunca ofrece** avisar; no repite al despedirse. Se quitó la oferta de `soledad` y `R1.pendiente_al_cerrar` del guion | Equipo, 19/11 |
| Consentimiento en crisis (D13) | `aviso_en_crisis`; revocar no cierra R4 | Adoptado: R4 se avisa con `aviso_en_crisis` aunque `compartir_familiar` esté vencido o revocado; revocar no cierra una R4 abierta; quien la recibe ve **solo esa alerta**. El resto de "sin consentimiento" y "tras revocar no ve nada" sigue como el 18/11 | Equipo, 19/11 |
| Estados de Vinculo (D10) | `rol` principal/alterno/contacto; `invitado → aceptado → autorizado` | Se adoptan los estados v2 (solo `autorizado` recibe datos) y se **conserva `orden`** en lugar de `rol` | Asesor (sin choque con decisiones del equipo) |
| Sin familiares + caso C (D10) | Caso C: Cochi guía el alta por voz | Durante una plática: solo apoyo y temas (decisión del 18/11); el alta por voz del primer familiar va en la configuración inicial o Ajustes. Sin familiares, R4 (nivel 3 o 4) va a Coordinación | Equipo 18/11; desde el nivel 3, confirmado por el equipo el 19/11 |
| Textos | `sin_consentimiento_cierre` original; "Sesiones registradas"; "Toca y habla" | Se conservan los textos del 18/11. Nuevos: `crisis.alta_sin_aviso` y `crisis.inminente_sin_aviso` (sin `aviso_en_crisis` no se dice que se avisó), `revocacion.*`, `R1.sin_familiares` | Asesor; validar con especialistas |
| `config_reglas.json`, `seed.json` | Versiones v2 | Integrados en P12 paso 1 (2026-11-19): niveles 1–4, bloques R4/R5, Don Frank, Salvador, Toño, consentimientos v2, rasgos de ficha; se conservan `orden`, Elena y las notas del 18/11 | Asesor |

| R1 con una alerta ya abierta | (no lo cubría) | El familiar nombrado **también recibe** la alerta abierta (la ve y la atiende), sin cambiar responsable ni plazo | Equipo, 19/11 |
| Nombre en R5 | (no lo cubría; docs/02 prohíbe guardar nombres de terceros) | Se guarda **solo** el nombre o apodo que la persona confirmó, en el motivo de la R5 | Equipo, 19/11 |
| R4 y consentimiento | `aviso_en_crisis` | R4 crea alerta solo con `aviso_en_crisis` vigente (con o sin `compartir_familiar`); sin él, solo el protocolo de crisis sin aviso | Asesor, al implementar (consecuencia directa de la decisión del 19/11) |

Contradicciones internas de v2 que se corrigieron al integrar:
- `CLAUDE.md` 5c decía que todo aviso lleva confirmación salvo R4, pero R2 y R3 avisan sin preguntar (por el
  consentimiento `compartir_familiar`). Se reescribió la regla.
- El prompt P04 de v2 todavía pedía "confirmación de R1" con sí/no, contra D9.
- `config_reglas.json` v2 mantenía "ventana_sesiones" y plazos 24 h / 2 h, distintos de `01`.

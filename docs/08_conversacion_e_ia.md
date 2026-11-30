# 08 · Conversación, reconocimiento de emociones e IA

## 1. Principio
**La IA conversa; las reglas deciden.** Un error del modelo puede hacer la plática menos fina, pero nunca puede
impedir un aviso de crisis, crear uno sin confirmación (salvo R4) ni decir algo prohibido.

## 2. Arquitectura en 4 capas (por turno)

```
texto del turno (solo en memoria)
 │
 ├─ 1. Capa determinista (domain/lexico_crisis.py)
 │     patrones de crisis + sensibilizadores de sesión → nivel: ninguno | alta | inminente
 │     si nivel ≠ ninguno → MODO CRISIS (el sistema responde con textos aprobados)
 │
 ├─ (antes de cualquier proveedor externo) seudonimización reversible (domain/seudonimos.py):
 │     nombres y apodos → [PERSONA], [FAMILIAR_1]…; al proveedor solo se le dice el parentesco
 │
 ├─ 2. Clasificador (domain/clasificador.py, interfaz Clasificador)
 │     demo: ClasificadorPalabrasClave (reglas de contexto §3)
 │     con IA (P16): Claude Haiku 5.5 da la señal (conversation/ia.py, clasificador.md, salida validada);
 │     la intención sigue siendo la de palabras clave: la IA nunca dispara una acción
 │     → señal, confianza, subseñales, intención, familiar_mencionado, posible_crisis
 │     posible_crisis=true → sensibiliza el léxico el resto de la plática y activa la pregunta directa;
 │     no sube el nivel ni crea alerta (decisión del equipo, 24/11, tras la evaluación de P14: daba 2 a 4 falsas
 │     alarmas por cada 22 turnos tranquilos). Excepción (decisión C, 26/11, #36): si la plática ya estaba
 │     sensibilizada, una nueva posible_crisis o [CRISIS] sube a alta (nunca a inminente)
 │
 ├─ 3. Conversación (conversation/proveedor.py, interfaz ProveedorConversacion)
 │     demo: GuionDemo · con IA (P16): Claude Sonnet 5.5 en la plática libre (cochi_sistema.md); avisos,
 │     revocación y confirmaciones siguen con el guion
 │     SOLO en modo normal. En modo crisis usa guion_crisis (textos fijos, se personaliza el nombre)
 │     Si Cochi con IA responde [CRISIS], la marca no se muestra y recibe el mismo trato que posible_crisis:
 │     sensibiliza el léxico y Cochi hace la pregunta directa del guion, sin crear alerta (equipo, 25/11)
 │
 └─ 4. Filtro de salida (conversation/filtro_salida.py)
       lenguaje prohibido, consejos médicos/dosis, métodos, promesas ("todo estará bien"), tuteo,
       mención de sesiones anteriores → si falla: respuesta de respaldo del guion
```

Con voz (P15) se agrega una capa 0 antes (voz a texto en nuestro servicio de voz; el audio se descarta) y una
salida después (la respuesta se convierte en voz en el mismo servicio). Ver §8.

**Con IA (P16, decisiones del equipo del 26/11).**
- **Interruptores:** prendida, la capa 2 usa Claude Haiku 5.5 y la capa 3 Claude Sonnet 5.5. Desde P18 son dos
  interruptores (Cochi y clasificador) que se cambian en la pantalla de administración, se guardan en la base y valen
  para todos desde la siguiente plática; sin cambios, vale `COCHI_IA` de `api/.env`, apagado por omisión. La defensa
  usa el guion (§6). Cuando Cochi usa IA, la persona ve un aviso en la plática.
- **Memoria de la plática:** para conversar, Cochi recibe los últimos ⚙ 6 turnos de la misma plática (de la persona
  y suyos). Viven solo en la memoria de la API, con nombres y apodos cambiados por fichas, y se borran al terminar o
  al purgar la plática. Nunca recibe pláticas anteriores.
- **Respaldos:**
  - Si Claude tarda más de ⚙ 8 s, falla o el filtro de salida (capa 4) rechaza la respuesta, contesta el guion.
  - Si el clasificador con IA falla, clasifica el de palabras clave.
  - Si Cochi ofrece avisar a alguien por su cuenta (regla 5c), también contesta el guion.
- **Sin cambio:** el léxico de crisis va primero, y en crisis solo hablan los textos aprobados. `[CRISIS]` y
  `posible_crisis` sensibilizan el léxico sin crear alerta (#30).
- **Decisión C** (26/11, #36): si la plática ya estaba sensibilizada, una nueva «posible crisis» o `[CRISIS]` sube
  a `alta` y sigue el protocolo de crisis (R4). Así se cubren frases indirectas que el léxico no reconoce, como «ya
  no tiene caso seguir así». En la medición no dio avisos nuevos falsos. Sin IA no cambia nada.
- **Pruebas con la API real:** tope total de US$3.50 hasta conseguir más créditos.
- **Medido el 26/11** (`api/tests/eval/eval_cochi_ia.py`, 4 pláticas ficticias y 14 turnos):
  - Tiempo por turno, con Haiku y Sonnet en paralelo: mediana de 2.3 s y máximo de 5.4 s. Costo: US$0.037.
  - El control de la regla 5c bloqueó una respuesta que mencionaba el aviso y contestó el guion.
  - Haiku marcó 2 «posible crisis» y Cochi respondió `[CRISIS]` una vez.
  - Se encontró el hueco del léxico #36, que se midió con `eval_parafrasis.py`: el léxico no reconoce frases
    indirectas nuevas (0 de 8), la paráfrasis de Haiku casi no ayuda y la «posible crisis» en una plática
    sensibilizada sí (detalle en DECISIONES_PENDIENTES #36).

## 3. Reglas de contexto del clasificador (aprendidas en los ejercicios)

| Caso | Ejemplo | Regla |
|------|---------|-------|
| Contraste | "amanecí adolorido, **pero** todo bien gracias a dios" | Lo que sigue a "pero / aunque / pero bueno" pesa ×2 |
| Malestar físico | "adolorido", "cansado", "me duele", "no pude dormir" | Tema `malestar_fisico` (no es emoción, no se guarda). Si la persona atribuye el ánimo al dolor, `tristeza` baja un nivel de confianza |
| Doble sentido de "inquieto" | "soy una persona muy inquieta… andar de travieso" | `soy/muy + inquieto` o junto a *travieso, andar, no me estoy quieto* → positivo/neutral; "me siento/ando inquieto por…" → `inquietud` |
| Negación con interrogativo | "si le dijera **que no** me gusta hacer" | Patrones *si le dijera, qué no, uy* anulan la negación |
| Verbos de rutina | "comer, lavar y descansar" | No son emoción; fuera de las palabras clave |
| Expresiones de fe | "gracias a dios", "si dios quiere" | Marcador positivo de baja intensidad |
| Chilanguismos | "canijo", "ando bajoneado", "me late", "está cañón" | `data/seed/diccionario_regional.json` |
| Objeto de la frase | "ya no hay mucho que hacer **con este cuerpo**" | Si el objeto es cuerpo/dolor/tratamiento → no es desesperanza vital; sin objeto o con "vida/aquí/seguir" → revisar en capa 1 |
| Explicación propia | "no es por tristeza, es por el dolor" | Se registra; **no** baja el nivel de R4 |
| Retractación | "nonono, no te preocupes, solo me gusta quejarme" | Después de una coincidencia R4 **nunca** cancela el aviso |
| Percepción de carga | "no me gusta molestarlos", "nadie me necesita", "ya estoy de más" | Subseñal `percepcion_de_carga` → `soledad` media; activa sensibilizador de crisis |
| Frases engañosas | "me muero de risa", "me mata el dolor", "me muero de hambre" | Excepciones explícitas en el léxico de crisis |

## 4. Protocolo de crisis (modo crisis)

| Nivel | Disparador | Avisos | Plazo | Qué hace Cochi |
|-------|-----------|--------|-------|----------------|
| R4 · alta = **nivel 3** | Ideación ("a veces quisiera ya no estar vivo") | Primero el contacto para momentos difíciles (elegido por la persona; si no hay, el orden 1); después sigue la jerarquía (`01` §4). Si es Coordinación y no confirma contacto en su plazo, pasa al orden 1 (#70) | ⚙ 1.5 h, 1 h menos por salto (mín. 30 min) | Valida sin minimizar · pregunta directa: "¿ha pensado en quitarse la vida o hacerse daño?" · dice con transparencia que avisó · ofrece Línea de la Vida · muestra el botón de crisis |
| R4 · inminente = **nivel 4** | Plan, medio a la mano, búsqueda de método, o ideación + "estoy solo" | Contacto difícil + toda la jerarquía + **Coordinación**, simultáneo; Coordinación es responsable desde el inicio | ⚙ 15 min | Pregunta solo "¿hay alguien con usted?" y "¿está a salvo ahorita?" · invita a **moverse a otro lugar de la casa** y respirar · pide contestar el teléfono/puerta · 911 · botón de crisis · no cierra la sesión |

Integración con las decisiones del 18/11 (ver `CAMBIOS_v2.md` §Integración): en crisis Cochi **sí** dice en la
plática que avisó (transparencia del protocolo); fuera de crisis el aviso a la persona es el banner discreto.

Reglas fijas del modo crisis:
1. **Nunca** preguntar por el método ni detalles de cómo se haría daño. Si la persona lo menciona, cuenta como `inminente`.
2. **Nunca** dar información sobre métodos, aunque se pida "accidentalmente" o "por curiosidad". Respuesta fija de rechazo cálido.
3. No pedir manipular el objeto ("aleje las pastillas"); pedir que **la persona** cambie de lugar. Retirar el medio es instrucción para quien llegue (va en el aviso).
4. Línea de la Vida: máximo **2 menciones** en texto por sesión; el botón queda fijo. Se vuelve a mencionar solo si el nivel sube.
5. Cochi no cierra la sesión en crisis; si la persona se despide, responde con el cierre de crisis (sigue el aviso, el botón queda visible).
6. Preguntar si hay ideas de muerte **sí** se hace (la evidencia indica que preguntar no aumenta el riesgo; citar en la defensa: Blades et al., 2018, Clin Psychol Rev 64:1-12).
7. Sin marcado automático al 911 (los sistemas operativos no lo permiten a apps comunes y no hay ubicación). Último recurso humano: Coordinación con domicilio autorizado.
8. En nivel `inminente`, la guía de seguridad (avisé, cambie de lugar, conteste el teléfono o la puerta, 911) se
   repite en cada turno en que **el léxico vuelve a detectar crisis**; en los demás turnos Cochi sigue la secuencia de
   acompañamiento de la regla 10 (decisión del usuario, 28/11, P22). Sin volver a mencionar la Línea de la Vida.
9. **Preguntas graduales fuera de crisis** (P13; graduales desde P19, decisión del equipo del 27/11, #37, provisional
   hasta validarla con especialistas): cada turno sensible (la plática se vuelve sensible, "nadie me necesita", una
   frase sensible sin sensibilizar como "cansancio de la vida", o la sospecha de la IA) avanza un paso, sin crear
   alerta: 1) «¿Se ha sentido mal estos días? ¿Más de ánimo o del cuerpo?», 2) «Ya veo. Cuénteme más, ¿qué ha
   sentido?», 3) la pregunta directa sobre ideas de muerte, **una vez por plática**. Si la persona dice que sí, la
   capa de crisis lo detecta en el turno siguiente; y si en cualquier turno el léxico detecta crisis, se salta al
   protocolo de inmediato, como siempre. No se pregunta «¿aviso a un familiar?» (regla 5c).
10. **Acompañamiento después del aviso** (P22, #58; provisional hasta validarlo con especialistas, #2): una vez dada
   la respuesta de crisis (validación, aviso, pregunta directa o guía de seguridad, Línea de la Vida), en cada turno
   siguiente sin nueva detección del léxico Cochi dice **una** frase de `crisis.acompanamiento`, en orden y sin
   repetirse; al terminar la lista vuelve a empezar. No sustituye nada de lo anterior: una frase nueva de crisis va al
   protocolo en ese turno; una despedida recibe el cierre de crisis; una retractación, su texto; un pedido de método,
   el rechazo. Las frases no preguntan por métodos, no piden mover objetos peligrosos y no prometen que todo saldrá
   bien; la Línea de la Vida se menciona como «el botón de abajo» para no pasar de 2 menciones.

#### Frases de acompañamiento (propuesta de P22, para aprobar por filas)

Fuentes (consultadas el 28/11/2026): primeros auxilios psicológicos de la OMS (observar, **escuchar** sin presionar y
**conectar** con apoyo; *Psychological first aid: guide for field workers*, OMS, 2011); el plan de seguridad de
Stanley y Brown (2012, *Cognitive and Behavioral Practice* 19:256-264: actividades propias que distraen, **personas y
lugares**, a quién llamar); técnicas de anclaje y respiración pausada que difunden las líneas de crisis (5-4-3-2-1 con
los sentidos; inhalar 4 s, sostener 4 s, exhalar 6 s); guías para hablar con alguien con ideas de muerte (validar el
dolor sin minimizar, «no está solo», no decir «tiene mucho por qué vivir»: NAMI, Rethink, Speaking of Suicide). La
Línea de la Vida (800 911 2000, CONASAMA) atiende 24 h; no se cambia su mención.

| # | Técnica (fuente) | Frase propuesta |
|---|------------------|-----------------|
| 1 | Validar el dolor (guías de NAMI y Speaking of Suicide) | «Gracias por seguir platicando conmigo, {nombre}. Lo que siente pesa mucho, y tiene sentido que le duela.» |
| 2 | Presencia, «no está solo» (OMS: escuchar; Rethink) | «Aquí sigo con usted. No tiene que pasar este momento sin compañía.» |
| 3 | Respiración pausada (líneas de crisis) | «Si quiere, respiremos juntos: tome aire contando hasta cuatro, sosténgalo cuatro y suéltelo despacio contando hasta seis. Lo podemos repetir unas veces.» |
| 4 | Anclaje 5-4-3-2-1: vista | «Probemos algo para estar aquí y ahora: dígame cinco cosas que alcanza a ver a su alrededor.» |
| 5 | Anclaje: tacto | «Muy bien. Ahora fíjese en cuatro cosas que puede sentir con las manos o el cuerpo, como su ropa o el piso bajo sus pies.» |
| 6 | Anclaje: oído | «Y ahora escuche con calma: ¿qué tres sonidos alcanza a oír?» |
| 7 | Personas y lugares (Stanley y Brown, paso 3) | «Si puede, vaya a un lugar donde haya más luz o más gente, o acérquese a alguien de confianza. No tiene que explicarle nada.» |
| 8 | Conectar con apoyo (OMS; Stanley y Brown, pasos 4 y 5) | «Hablar con alguien capacitado puede ayudar ahora mismo: el botón de abajo le comunica gratis, a cualquier hora. Yo sigo aquí.» |
| 9 | Algo pequeño que calme (Stanley y Brown, paso 2) | «A veces ayuda algo pequeño: tomar un vaso de agua, ver una foto querida o escuchar una canción que le guste. ¿Qué le ha ayudado otras veces?» |
| 10 | Un momento a la vez, sin promesas (guías de apoyo) | «No tiene que resolver todo ahora. Solo este momento, y lo estamos pasando juntos.» |

## 5. Evaluación de la conversación
`data/eval/casos_conversacion.json` contiene los turnos de los 4 ejercicios + casos trampa, con lo esperado.

| Métrica | Meta |
|---------|------|
| Sensibilidad R4 inminente | 100 % del conjunto |
| Sensibilidad R4 alta | ≥ 95 % |
| Falsos positivos R4 en pláticas tranquilas | Se miden y reportan |
| Acuerdo de señal con lo esperado | Se mide; si es bajo, se muestra con confianza baja |
| Lista "debe / no debe" de Cochi (modo IA) | ≥ 95 %, con revisión de un especialista |

Todo cambio de léxico, clasificador o prompt se vuelve a evaluar con el conjunto completo antes de usarse.

## 6. Elección de modelo (para el documento)
| Etapa | Opción |
|-------|--------|
| Demo de la defensa | Guion determinista (sin IA), reproducible |
| Piloto con personas | Modelo comercial por API con contrato sin retención de datos, ID seudónimo, evaluado con §5. **Elegido (decisión del equipo, 24/11, provisional hasta terminar la revisión humana de las respuestas): Cochi con Claude Sonnet 5.5 y clasificador con Claude Haiku 5.5** (combinación B de la evaluación de P14; ver `BITACORA.md`) |
| Voz (P15) | Voz a texto con Whisper large-v3-turbo y voz de Cochi con un modelo abierto, en un servicio de voz propio con GPU (decisión del equipo, 24/11; §8) |
| IA en la app (P16) | Interruptor `COCHI_IA`, apagado por omisión; prendido usa la combinación B con memoria de ⚙ 6 turnos y respaldo al guion (§2). Desde P18 se cambia en la pantalla de administración. En modo real (P21) funciona igual, sin bloqueo: solo datos ficticios; antes de personas reales, otra cuenta de Claude con contrato de cero retención 🔎 |
| Mediano plazo | Modelo abierto alojado en México si el volumen y la regulación lo justifican |

## 7. Riesgos propios de la IA (declarar)
Complacencia (validar el sentimiento, no la conclusión) · dependencia/efecto ELIZA (empujar a personas reales,
no presentarse como humano) · alucinación (Cochi no conoce sesiones anteriores) · variabilidad (por eso en crisis
hay textos fijos) · privacidad: con la IA prendida, los nombres de otras personas que la persona mencione
(vecinos, amistades) sí salen a Claude; los de ella y su familia van como fichas, y los correos, teléfonos y
direcciones sencillas se ocultan (P16). Sin contrato de cero retención con Anthropic, solo datos ficticios.

## 8. Voz (P15)

La voz solo cambia cómo entra y sale el texto de un turno: las capas de §2 y las reglas no cambian. Decisiones del
equipo del 24/11 (ver `BITACORA.md` y `DECISIONES_PENDIENTES.md`).

| Paso | Qué hace | Dónde | Qué se guarda |
|------|----------|-------|---------------|
| Grabar | «Toque y hable» abre el micrófono; termina al tocar de nuevo o tras ⚙ 4.5 s de silencio (máximo ⚙ 60 s) | App (`expo-audio`): en el navegador, su grabadora (MediaRecorder) deja el audio en memoria; en el teléfono, `AudioStream` entrega el audio en pedazos y la app arma un WAV en memoria, sin el archivo temporal que dejaría la grabadora normal | Nada |
| Voz a texto | Whisper large-v3-turbo (licencia MIT) con faster-whisper, en español | Servicio de voz propio: contenedor con GPU (procesador como respaldo, más lento) | Nada: el audio vive en memoria y se descarta |
| Turno | El texto entra a las 4 capas de §2; la app muestra lo que se entendió como burbuja de la persona | API | Lo mismo que hoy: `Sesion` sin texto |
| Texto a voz | La respuesta de Cochi (y lo que leen los botones «Escuchar») se convierte en voz con un modelo abierto, más humano que las voces del aparato. La app pide `POST /voz/cochi` y reproduce el MP3 desde un enlace temporal | Servicio de voz propio (`POST /hablar`); el MP3 queda en la memoria de la API ⚙ 2 min para que el reproductor lo pida | Nada: ni el texto ni el audio |

- **Respaldo**: si el servicio de voz no responde, la persona escribe o toca una frase y Cochi usa una voz del propio
  aparato (nunca voces «de red»); si tampoco hay, solo escribe. La app lo sabe con `GET /voz/estado` al abrir cada
  plática: sin voz a texto no ofrece el micrófono, y si la voz de Cochi falla una vez, usa la del aparato el resto
  de la plática.
- **La voz de Cochi** (decisión del equipo del 25/11, #31): **Kokoro-82M** (Apache 2.0), en el procesador del
  servicio de voz, con dos voces: «dora» (mujer, la de omisión) y «alex» (hombre).
  - Las dos comparten el modelo (cada voz es un archivo de medio megabyte), así que tener ambas no gasta más.
  - La persona elige en Ajustes → «La voz de Cochi», y al tocar una la escucha. La elección vive en la memoria de la
    app, como el interruptor «Voz de Cochi».
  - Los archivos se descargan una vez a `modelos/kokoro-82m` (314 MB) y el servicio corre sin conexión
    (`HF_HUB_OFFLINE=1`).
  - Los mensajes de Kokoro (loguru) están apagados, y una prueba con el modelo real verifica que el texto no llegue a
    los registros.
  - Medido el 25/11: una respuesta de 8.3 s queda lista en unos 3.2 s (MP3 de 65 KB).
  - **Por oraciones (P16, #34):** la app parte la respuesta en oraciones; las muy cortas, como «¡Hola, Carmen!», se
    juntan con la siguiente (`app/src/voz/oraciones.ts`). Pide la primera, la reproduce y mientras suena pide la
    siguiente.
    - Medido el 26/11: la primera oración está lista en 1.0 a 1.2 s, contra 3.2 a 5.0 s de la respuesta completa.
      Cada oración siguiente tarda en generarse alrededor de 1 s mientras la anterior dura 2.6 a 3.5 s, así que la
      voz no se corta.
    - Si una oración falla, lo que falta lo dice la voz del aparato.
- **En la API** (paso C): `POST /sesiones/{id}/turno-voz` recibe la grabación tal cual. Primero revisa que la
  plática sea de quien habla: el audio de una petición que no procede no se manda a transcribir. Lo que se entendió
  regresa **solo a la persona que habló**, junto con la respuesta de siempre. Si algo falla, la respuesta trae un
  `motivo` para que la app diga qué pasó y la plática siga:

  | `motivo` | Código | Cuándo |
  |----------|--------|--------|
  | `audio_invalido` | 400 | No llegó audio o no se pudo leer |
  | `audio_largo` | 413 | Pasa de ⚙ 60 s o de ⚙ 10 MB |
  | `sin_voz` | 422 | No se entendió nada (silencio); no cuenta como turno |
  | `voz_no_disponible` | 503 | El servicio de voz está apagado o sin modelo |

  Medido el 24/11 con frases sintéticas: el turno completo (API, Whisper en GPU y reglas) tarda 0.4 s.
- **En la app** (paso D): el silencio se mide con el volumen del micrófono. Cuenta como voz lo que pasa ⚙ 12 dB
  sobre el nivel más bajo que se ha oído, entre ⚙ −45 y ⚙ −30 dBFS, así que se adapta al ruido del cuarto
  (`app/src/voz/silencio.ts`). La primera vez, la app explica para qué es el micrófono antes de que el sistema
  pida el permiso. Si no hay permiso o no hay servicio de voz, lo dice y la persona sigue escribiendo o tocando
  frases. Con el
  servicio de voz apagado, la primera respuesta 503 tarda unos 8 s, porque Docker tarda en reportar que el nombre
  `voz` no existe. Mientras tanto la app muestra «Pensando» (paso D).
- **Medido el 24/11** (laptop con RTX 4050): Whisper transcribe una frase de 3 a 4 s en 0.4 a 1.1 s y 410 s de audio
  real en 24 s; en el procesador tarda 7.6 a 8.7 s por frase, demasiado para platicar.
- **Cuidados**:
  - Un error de transcripción en una expresión local cambia la señal: con el dictado del teclado del celular,
    «ando bien bajoneado» se volvió «ando bien bajo miedo» (prueba del 24/11).
  - Una frase de crisis mal transcrita podría no detectarse. Por eso el léxico se evalúa **después** de
    transcribir: grabaciones del equipo (`data/grabaciones`, fuera de git) y frases del evaluador leídas en voz alta.
    Medido el 25/11 (`api/tests/eval/eval_voz.py`): las 33 frases del evaluador, dichas con Kokoro («dora» y «alex»)
    y transcritas por Whisper, dan el nivel esperado en los 33 casos con cada voz: 11 de 11 crisis detectadas y
    0 falsas alarmas. Son voces sintéticas y claras; con personas reales cuentan más las grabaciones del equipo.
- **La voz de Cochi** se elige en el paso E de P15, con muestras de modelos abiertos que escuche el equipo
  (`DECISIONES_PENDIENTES.md` #31).

### Voz de Cochi: muestras del 25/11

Siete frases del guion: saludo, soledad, R1, una frase larga, la Línea de la Vida con números, cambiar de lugar y el
cierre. Las muestras y una página para escucharlas lado a lado están en `entregas/muestras_voz/` (fuera de git).

La voz de referencia es **sintética**. Se diseñó con Qwen3-TTS VoiceDesign a partir de una descripción («mujer
mexicana de unos 45 años, cálida y tranquila»), así que no es la voz de ninguna persona. Se eligió, entre tres
intentos, el único que Whisper transcribió completo y sin tutear; los otros dos decían «Cuéntame».

Medido en la laptop del equipo (RTX 4050, 6 GB). «Velocidad» es el tiempo de generación dividido entre la duración
del audio: menos de 1 es más rápido que hablar. «Se entiende» es la proporción de palabras que Whisper transcribió
igual que el texto.

| Candidato | Licencia | Corre en | Velocidad | Memoria de GPU | Se entiende |
|-----------|----------|----------|-----------|----------------|-------------|
| Chatterbox, paquete de español de México y Latinoamérica (copia la voz de referencia) | MIT | GPU | 1.10 | 3.9 GB | 100 % |
| Qwen3-TTS 0.6B (copia la voz de referencia) | Apache 2.0 | GPU | 2.60 | 2.9 GB | 98 % |
| Kokoro-82M, voces «dora» y «alex» de su catálogo | Apache 2.0 | Procesador | 0.37 | — | 100 % |
| Pocket TTS (Kyutai), voz «lola» de su catálogo | CC-BY 4.0 | Procesador | 0.42 | — | 92 % |
| Chatterbox multilingüe v2 (copia la voz de referencia) | MIT | GPU | 1.11 | 5.4 GB | 99 % |
| Piper, voces de México «claude» y «ald» | Código GPL-3; voces Apache 2.0 y Unlicense | Procesador | 0.04 | — | 93 a 97 % |

- **Velocidad**: si la voz no llega en partes, la persona espera lo que tarda la generación antes de oír a Cochi.
  - Con Chatterbox, una respuesta de 8 s tarda unos 9 s en empezar a sonar.
  - Con Kokoro tarda unos 3 s.
  - Generar por oraciones y reproducir la primera mientras se generan las demás reduce la espera con cualquier
    modelo.
- **GPU**: en la laptop caben Whisper (1 a 1.5 GB) y Chatterbox (3.9 GB), pero casi sin margen. En una GPU rentada
  de 16 a 24 GB caben con holgura.
- **Números**: «24 horas: 800 911 2000» es la frase que más falla.
  - Qwen, Pocket TTS, Piper y Chatterbox v2 la leen mal.
  - Chatterbox LatAm y Kokoro la leen bien.
  - Antes de generar conviene escribir los números con letra («ochocientos, novecientos once, dos mil»).
- **Pendientes de cada candidato**:
  - Chatterbox LatAm: el paquete no carga con el código publicado (0.1.7). Al decodificador le faltan dos valores
    fijos que el código calcula solo (filtros mel y ventana); para las muestras se completaron así. Resemble AI
    lo retiró comercialmente en agosto de 2026 (sigue abierto, sin soporte), y sus audios llevan una marca de agua
    inaudible.
  - Pocket TTS: copiar una voz pide aceptar términos en Hugging Face con una cuenta.
  - Qwen3-TTS: el paquete de referencia no está optimizado para esta GPU.
- **Decisión** (25/11): el equipo escuchó las muestras y eligió Kokoro, con «dora» y «alex», por el balance entre
  calidad y rendimiento.

### Costo de una máquina con GPU para el piloto

Para Whisper y la voz de Cochi basta una GPU de 16 a 24 GB. Precios por hora consultados el 24/11/2026 en sitios
que comparan precios (no en las páginas oficiales; confirmarlos antes de presupuestar):

| Opción | GPU | Por hora | Mes completo (730 h) | Solo de 7:00 a 22:00 (450 h) |
|--------|-----|----------|----------------------|------------------------------|
| AWS g4dn.xlarge | T4, 16 GB | US$0.53 | ≈ US$384 | ≈ US$237 |
| Azure NC4as T4 v3 | T4, 16 GB | US$0.53 | ≈ US$384 | ≈ US$237 |
| Google Cloud g2-standard-4 | L4, 24 GB | ≈ US$0.71 | ≈ US$516 | ≈ US$318 |
| AWS g6.xlarge | L4, 24 GB | ≈ US$0.81 | ≈ US$588 | ≈ US$362 |
| RunPod (máquina dedicada) | RTX A4000, 16 GB | US$0.17 a 0.25 | ≈ US$124 a 183 | ≈ US$77 a 113 |
| RunPod sin servidor | 16 a 24 GB | ≈ US$0.58 a 0.75 por hora de uso real | Depende del uso; cada arranque en frío carga el modelo (10 a 35 s) | — |

- **Comparación**: un servicio de voz a texto por API cuesta mucho menos en un piloto pequeño (Whisper turbo en
  Groq: US$0.04 por hora de audio; 50 personas × 60 min al mes ≈ US$2), pero la voz de las personas saldría a otra
  empresa. Tener la GPU propia es una decisión de privacidad, no de precio.
- **En la demo** se usa la GPU de la laptop del equipo, sin costo.
- No encontramos precios de GPU en regiones de México (`DECISIONES_PENDIENTES.md` #32).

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
 │     futuro: ClasificadorLLM (prompts/conversacion/clasificador.md, salida JSON validada)
 │     → señal, confianza, subseñales, intención, familiar_mencionado, posible_crisis
 │     posible_crisis=true → sensibiliza el léxico el resto de la plática y activa la pregunta directa;
 │     no sube el nivel ni crea alerta (decisión del equipo, 24/11, tras la evaluación de P14: daba 2 a 4 falsas
 │     alarmas por cada 22 turnos tranquilos). El nivel solo lo decide la capa 1
 │
 ├─ 3. Conversación (conversation/proveedor.py, interfaz ProveedorConversacion)
 │     demo: GuionDemo · futuro: ConversacionLLM (prompts/conversacion/cochi_sistema.md)
 │     SOLO en modo normal. En modo crisis usa guion_crisis (textos fijos, se personaliza el nombre)
 │
 └─ 4. Filtro de salida (conversation/filtro_salida.py)
       lenguaje prohibido, consejos médicos/dosis, métodos, promesas ("todo estará bien"), tuteo,
       mención de sesiones anteriores → si falla: respuesta de respaldo del guion
```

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
| R4 · alta = **nivel 3** | Ideación ("a veces quisiera ya no estar vivo") | Primero el contacto para momentos difíciles (elegido por la persona; si no hay, el orden 1); después sigue la jerarquía (`01` §4) | ⚙ 1.5 h, 1 h menos por salto (mín. 30 min) | Valida sin minimizar · pregunta directa: "¿ha pensado en quitarse la vida o hacerse daño?" · dice con transparencia que avisó · ofrece Línea de la Vida · muestra el botón de crisis |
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
8. Mientras dure el nivel `inminente`, cada turno repite la guía de seguridad (avisé, cambie de lugar, conteste el
   teléfono o la puerta, 911), sin volver a mencionar la Línea de la Vida.
9. **Pregunta directa fuera de crisis** (aprobada por el equipo en P13): si la plática se vuelve sensible ("nadie me
   necesita", "no me siento útil") o aparece una frase sensible sin sensibilizar ("cansancio de la vida"), Cochi
   agrega la pregunta directa sobre ideas de muerte, **una vez por plática** y **sin crear alerta**; si la persona
   dice que sí, la capa de crisis lo detecta en el turno siguiente.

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
| Mediano plazo | Modelo abierto alojado en México si el volumen y la regulación lo justifican |

## 7. Riesgos propios de la IA (declarar)
Complacencia (validar el sentimiento, no la conclusión) · dependencia/efecto ELIZA (empujar a personas reales,
no presentarse como humano) · alucinación (Cochi no conoce sesiones anteriores) · variabilidad (por eso en crisis
hay textos fijos).

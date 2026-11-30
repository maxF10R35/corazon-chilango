<!-- Generado desde entregas/construir/contenido/06_seccion_sie.mjs (P24 paso E); el PDF y el Word están en entregas/06_seccion_sie.*. -->

# Sección SIE: sistemas de información de Corazón Chilango

Las seis piezas que pidió la retroalimentación: actores y datos, arquitectura, modelo ER con ID único, indicadores, opciones con costo, ERP y LFPDPPP

Corazón Chilango · prototipo con **datos ficticios** (piloto en la alcaldía Coyoacán) · 29 de noviembre de 2026 · Grupo 602 · Flores Villalpando, Palacios Rivas, Valle Padrón

**En una página**

La «organización» que se analiza es el servicio: sus usuarios, su app y los terceros que usa. Las seis piezas responden al incidente crítico de la UCA: **la información fragmentada, la alerta que no llega y los identificadores duplicados**. Dos piezas cambiaron la app y ya están **construidas y probadas** (el contacto único y los indicadores de Coordinación); las otras cuatro se documentan aquí.

| Pieza | Qué responde | Estado |
| --- | --- | --- |
| 1 · Actores y datos | ¿Quién necesita qué dato para actuar y a quién se lo pasa? | Documento |
| 2 · Arquitectura de despliegue | ¿Qué sistemas hay en el piloto, dónde viven y cómo se conectan? | Documento |
| 3 · Modelo ER con ID único | ¿Cómo sabe el sistema que dos registros son el mismo contacto? | **Construido** (P24) |
| 4 · Tres indicadores con mockup | ¿Qué decisión toma Coordinación con esta información? | **Construido** (P24) |
| 5 · Opciones con costo | ¿Por qué esta tecnología y cuánto cuesta al mes? | Precios oficiales del 29/11 |
| 6 · ERP y LFPDPPP | ¿Por qué no hay ERP? ¿Con qué base legal se tratan los datos? | Documento |

## 1. Actores y datos

La matriz de permisos dice qué **ve** cada rol; esta tabla agrega qué dato **necesita para actuar**. Así se justifica, por ejemplo, que Coordinación no vea la tendencia: para llamar le basta el nombre de pila, el teléfono, la regla y los intentos previos. **TPS** = sesiones, alertas, acciones y eventos; **CRM** = personas, contactos, vínculos y consentimientos; **MIS** = cálculos (tendencia, panel, indicadores) que no se guardan.

| Rol | Qué necesita para actuar | Qué produce | Sistema |
| --- | --- | --- | --- |
| Persona mayor | La plática con Cochi, sus permisos, su familia (con el teléfono de los autorizados) y sus recordatorios | Señal emocional de cada plática (sin el texto), consentimientos, «No era así», pedir que le llamen (R1) o que agreguen a alguien (R5), su contacto para momentos difíciles | CRM, TPS |
| Familiar principal | Alerta abierta con regla, nivel y plazo; tendencia semanal y panel; teléfono de la persona | Llamé, Visité, Descarté o «No puedo atender», con nota; alta de contactos; propuestas de medicamentos y de la ficha; PIN nuevo si lo olvidó | TPS, CRM, MIS |
| Contacto alterno | Solo la alerta que le llegó por la jerarquía (o en crisis inminente) | Llamé, Visité, Descarté o «No puedo atender» | TPS |
| Contacto para momentos difíciles | La alerta R4 alta, antes que nadie | Las mismas acciones | TPS |
| Cuidador que registró a la persona | Solo la lista de quienes agregó, hasta que ella lo autoriza | El registro de la persona y el alta de sus familiares | CRM |
| Coordinación CC | Nombre de pila, ID seudónimo, teléfono, regla, nivel e intentos; domicilio solo en crisis inminente; los tres indicadores | Intentos de contacto, cierre con motivo, llamada al 911 registrada (la app nunca marca sola) | TPS, MIS |
| Administración | Conteos de usuarios y cifras de uso de la IA (solo números) | Prender o apagar la IA para todos | Operación |

## 2. Arquitectura de despliegue

Hoy todo corre en la computadora del equipo y los teléfonos se conectan por Wi-Fi. Para el piloto, la API y la base de datos van a una nube en **Querétaro** (Azure Mexico Central, la región que se cotizó en la pieza 5), cifradas y bajo control del equipo. La voz se queda en un servidor con GPU propio: el audio nunca sale a otra empresa.

```mermaid
flowchart TB
  subgraph TEL["Teléfono de cada usuario · app"]
    direction LR
    PM["Persona mayor<br/>platica con Cochi<br/>por voz o texto"]
    FA["Familiar 1, luego 2<br/>recibe la alerta<br/>con plazo según el nivel"]
    CO["Coordinación CC<br/>si vence el último plazo<br/>llama y cierra con motivo"]
    FA -- "si vence<br/>el plazo" --> CO
  end
  subgraph NUBE["Nube cifrada (Querétaro)"]
    direction LR
    VOZ["Voz con GPU propia<br/>Whisper y Kokoro<br/>audio solo en memoria"]
    API["API · contenedor gestionado<br/>TPS · CRM · MIS<br/>reglas R1 a R5 y plazos"]
    DB[("PostgreSQL gestionado<br/>cifrado y respaldos<br/>sin texto de las pláticas")]
    VOZ <-- "audio" --> API
    API --> DB
  end
  subgraph EXT["Otras empresas"]
    direction LR
    IA["Claude · opcional<br/>cero retención<br/>texto con fichas"]
    PUSH["Firebase<br/>aviso push<br/>texto fijo"]
    MAIL["Correo<br/>solo un código"]
  end
  PM -- "HTTPS" --> API
  API -- "la alerta" --> FA
  API -.-> EXT
```

La ruta de una alerta: la API aplica las reglas y crea la alerta; sube por la jerarquía de familiares y, si vence el último plazo, llega a Coordinación. La base guarda señales y alertas, nunca el texto de la plática. Firebase, el correo y Claude son «personas encargadas» (art. 2, fr. XII de la LFPDPPP) y reciben lo mínimo.

| Componente | Prototipo (hoy) | Piloto |
| --- | --- | --- |
| App | APK Android y navegador, por Wi-Fi | Google Play; HTTPS hacia la nube |
| API (TPS, CRM, MIS) | Contenedor en la computadora del equipo | Contenedor gestionado en Querétaro |
| Base de datos | SQLite | PostgreSQL gestionado, cifrado en reposo y con respaldos |
| Voz (Whisper y Kokoro) | Contenedor con la GPU de la laptop | Al inicio la misma GPU; después una máquina con GPU en Querétaro |
| IA (Claude) | Apagada por omisión | Solo con contrato de cero retención |
| Avisos y correo | Firebase y un correo de pruebas (P23) | Firebase y un correo empresarial con contrato de datos |

## 3. Modelo ER con ID único

Antes cada alta creaba un contacto nuevo: si dos personas mayores registraban al mismo hijo con apodos distintos, el sistema tenía dos contactos para un solo humano. Desde P24 **el teléfono identifica al contacto** (índice único) y el parentesco, los apodos y el nombre con que lo dio de alta cada persona viven en el **vínculo**. Ya está construido y probado.

```mermaid
erDiagram
  PERSONA ||--o{ VINCULO : "tiene"
  FAMILIAR ||--o{ VINCULO : "es contacto en"
  PERSONA ||--o{ CONSENTIMIENTO : "otorga o retira"
  PERSONA ||--o{ SESION : "señal de cada plática"
  PERSONA ||--o{ ALERTA : "una de bienestar abierta"
  ALERTA ||--o{ EVENTO_ALERTA : "bitácora, nada se borra"
  ALERTA ||--o{ ACCION_FAMILIAR : "Llamé, Visité, Descarté..."
  PERSONA {
    string id PK "seudónimo P-0012"
    string nombre_pila
    string telefono "con él entra a la app"
    string contacto_dificil_id
    string domicilio_emergencia "solo con permiso"
  }
  FAMILIAR {
    string id PK "F- y 8 caracteres, sin el nombre"
    string nombre_pila
    string telefono UK "identifica al contacto"
    string correo
  }
  VINCULO {
    string persona_id PK,FK
    string familiar_id PK,FK
    string parentesco
    json apodos "de esta persona"
    string nombre_dado
    int orden "1 = principal"
    string estado "invitado, aceptado, autorizado"
  }
  CONSENTIMIENTO {
    int id PK
    string persona_id FK
    string tipo
    datetime otorgado_en
    datetime vence_en
    bool vigente
  }
  SESION {
    int id PK
    string persona_id FK
    string etiqueta
    string confianza
    string version_clasificador
  }
  ALERTA {
    int id PK
    string persona_id FK
    string regla
    int nivel
    string estado
    string responsable_id "familiar o Coordinación"
    int posicion_cadena
  }
  EVENTO_ALERTA {
    int id PK
    int alerta_id FK
    datetime fecha
    string actor_id
    string de_estado
    string a_estado
    string motivo
  }
  ACCION_FAMILIAR {
    int id PK
    int alerta_id FK
    string actor_id
    string tipo
  }
```

Un mismo hijo puede ser contacto de su mamá y de su papá sin duplicarse: un FAMILIAR, dos VINCULOS. La señal emocional (SESION) guarda solo la etiqueta, su confianza y la versión del clasificador; nunca el texto.

### Regla anti-duplicados (como quedó construida)

- **Al dar de alta** se busca el teléfono. Si ya existe, solo se crea un VINCULO nuevo, con el parentesco, los apodos y el nombre que dio quien lo agrega; el contacto conserva su nombre y su correo.
- **El contacto acepta** el vínculo nuevo (en su app si ya tenía cuenta, o con su código) y después la persona lo autoriza, como siempre.
- **No se revela quién usa la app**: a quien lo agrega se le responde igual exista o no, y lo ve con el nombre que le dio hasta que el contacto acepta.
- **El mismo teléfono dos veces** para la misma persona se rechaza. La jerarquía de una persona nunca tiene al mismo humano dos veces.
- **Si cambia de número**, lo cambia el propio contacto (o el principal, mientras el contacto no tenga cuenta). Queda un evento en cada persona que lo tiene, sin los números; nunca se crea un contacto nuevo.
- **Bases anteriores**: al arrancar, los apodos pasan al vínculo y el teléfono queda único; si hay teléfonos repetidos, se reporta y no se fusiona nada solo.

## 4. Tres indicadores con mockup

La tendencia semanal es para la familia; estos tres indicadores son para Coordinación. Se calculan en el MIS en cada consulta (no se guardan), con las alertas de bienestar de los **últimos 28 días**, por nivel y por semana, solo de personas que dieron permiso de aviso a Coordinación. **Con menos de 5 alertas** no se da la cifra («Aún hay pocas alertas para calcularlo»), para que no pueda señalar a una persona.

| Indicador | Fórmula | Decisión que apoya | Quién la toma |
| --- | --- | --- | --- |
| Atendidas a tiempo (%) | Alertas cerradas como Atendida antes de que venciera el plazo de quien la tenía, entre las cerradas por una persona (Atendida o Descartada) | Si baja en un nivel, revisar los plazos de `config_reglas.json` | Coordinación CC |
| Tiempo para cerrarlas | Promedio de (fecha de cierre − fecha de creación), en minutos, por nivel | Si supera el plazo del nivel, reforzar el aviso al familiar principal | Coordinación CC |
| Llegan a Coordinación (%) | Alertas que pasaron por «Pendiente de seguimiento humano», entre las creadas | Si sube, la red familiar no responde: invitar a sumar contactos o ampliar el horario de Coordinación | Coordinación CC |

*Captura `entregas/img/entrega-indicadores.png`: **Pendientes de Coordinación CC**. Arriba, las tres tarjetas (con «esta semana» y por nivel); abajo, la lista ordenada por vencimiento, con las R4 inminentes primero. Pantalla real de la app con **cifras ficticias** (en la demo hay pocas alertas).*

## 5. Opciones con costo

Precios de lista de la **API oficial de precios de Microsoft Azure**, región Mexico Central (Querétaro), consultados el **29/11/2026**; los de Claude, de la página oficial de Anthropic (24/11/2026) con el costo por turno medido el 26/11. Supuesto del piloto: **50 personas**, una plática diaria de 8 turnos (unos 80 segundos de voz). Meses de 730 horas.

| Componente | Opción A | Opción B | Efecto en privacidad | Decisión |
| --- | --- | --- | --- | --- |
| API | Servidor virtual propio (B2s, 2 vCPU, 4 GB): US$0.0458/h ≈ **US$33/mes** | Contenedor gestionado (Container Apps): 0.5 vCPU y 1 GiB siempre encendido, 10 % del tiempo activo ≈ **US$15/mes** | Igual en ambas | **B**: ya usamos Docker y no hay servidor que administrar |
| Base de datos | PostgreSQL instalado por nosotros en ese servidor: sin costo extra, pero respaldos y cifrado a mano | PostgreSQL gestionado (B1ms): US$0.0187/h + 32 GB a US$0.1265 ≈ **US$18/mes** | Igual, si ambas cifran | **B**: respaldos y cifrado incluidos |
| Voz | Whisper y Kokoro en GPU bajo nuestro control: al inicio la GPU del equipo (US$0); en Querétaro, NV12ads A10 v5 a US$1.002/h ≈ **US$451/mes** de 7:00 a 22:00 | Servicio externo de voz a texto (Azure Speech S1, US$1.00 por hora de audio) ≈ **US$33/mes** | En B el audio sale a otra empresa | **A**: respeta la regla de que el audio no sale |
| IA para conversar | Claude con tope de gasto: US$0.0026 por turno × 12,000 turnos ≈ **US$31/mes** | Solo el guion, sin IA: US$0 | En A salen palabras de la plática (con fichas en vez de nombres) | **A** solo con contrato de cero retención; si no, **B** |

| Costo al mes del piloto (opciones elegidas) | US$ |
| --- | --- |
| API + base gestionada + IA, con la voz en la GPU del equipo | **≈ 64** (MXN 1,180 a 18.50) |
| Lo mismo, con la voz en una GPU de Querétaro de 7:00 a 22:00 | **≈ 515** (MXN 9,530) |

- **Querétaro tiene GPU** (A10 en porciones), pero **no T4**: la T4 más cercana (NC4as T4 v3) está en Texas a US$0.631/h. Esto responde la duda #32.
- Sin contar la Coordinación (una persona) ni los costos únicos; el presupuesto completo, con tres escenarios, está en el documento «De prototipo a producción: requisitos y costos» (27/11), que usó regiones de Estados Unidos y equipos más grandes.
- Avisos push (Firebase) y correo no se cotizaron aquí.

**Implementación gradual.** El piloto ya es una implementación por fases: **primero Coyoacán**, con datos reales y la Coordinación a cargo del equipo; **después, otra alcaldía**. Cada fase empieza solo cuando se cumple su criterio (léxico validado por especialistas, aviso de privacidad revisado, plazos ajustados con los indicadores de la pieza 4).

## 6. ERP y LFPDPPP

### ERP

El piloto no administra inventario, pagos ni personal contratado; la Coordinación la cubre el propio equipo. **Por eso no hay ERP en esta etapa.** Haría falta si el servicio contratara coordinadores o cobrara una suscripción (los planes del documento del 27/11).

### LFPDPPP

La ley vigente es la **Ley Federal de Protección de Datos Personales en Posesión de los Particulares** publicada en el DOF el **20 de marzo de 2025** (última reforma, 14/11/2025); la de 2010 quedó abrogada y la autoridad ya no es el INAI sino la **Secretaría Anticorrupción y Buen Gobierno** (art. 2, fr. XV). La señal emocional, el «malestar físico sí o no» y los medicamentos revelan el estado de salud: son **datos sensibles** (art. 2, fr. VI).

| Qué pide la ley | Artículo | Cómo lo cumple Corazón Chilango (o qué falta) |
| --- | --- | --- |
| Consentimiento expreso y por escrito para datos sensibles, con firma autógrafa, firma electrónica o «cualquier mecanismo de autenticación» | 8 | La persona acepta el aviso (versión y fecha) y da cada permiso uno por uno con su cuenta (PIN). **Pendiente** (#47): decidir con el equipo si suma una firma electrónica |
| El consentimiento expreso puede darse por medios electrónicos | 7 | Permisos uno por uno, con «Escuchar», en la configuración inicial y en Ajustes; cada cambio queda con fecha |
| Tratar solo lo necesario y limitar el periodo para los sensibles | 12 | Nunca se guarda el texto ni el audio de las pláticas; solo la señal, su confianza y la versión del clasificador |
| Aviso de privacidad con identidad y domicilio, datos sensibles, finalidades, derechos ARCO y cambios | 14 y 15 | Borrador en la app y versión del equipo en revisión; **pendiente** la revisión legal (#46) y nombrar a los encargados (#60) |
| Derechos ARCO; **cancelación** | 21 y 24 | **«Borrar mi historial»** (Ajustes) es la forma de atender la cancelación: borra sus señales y solo queda la fecha del borrado |
| Oposición, también a evaluaciones automatizadas sin intervención humana | 26 | «Dejar de compartir» y cada permiso se pueden retirar; una alerta nunca se cierra sola y la señal es «experimental»; «No era así» la corrige |
| Responder en 20 días hábiles y hacerlo efectivo en 15 | 31 (y 2, fr. VIII) | Plazos del aviso de privacidad; el correo de la app recibe las solicitudes |
| Medidas de seguridad administrativas, técnicas y físicas | 18 | PIN y contraseñas solo como hash, sesiones que se cierran, seudónimos hacia la IA; **pendiente** cifrado en reposo y HTTPS (#49) |
| Avisar de inmediato las vulneraciones que afecten a las personas | 19 | **Pendiente**: procedimiento escrito antes del piloto |
| Personas encargadas (tratan datos por cuenta del responsable) | 2, fr. XII | Firebase, el correo y Claude; reciben lo mínimo y se nombran en el aviso (#60) |

## Fuentes

- Retroalimentación SIE del Grupo 602 (`docs/Recursos/602_SIE_CorazonChilango_Retroalimentacion.pdf`).
- [API de precios de Azure (Azure Retail Prices)](https://prices.azure.com/api/retail/prices), región `mexicocentral` (y `southcentralus` para la T4 y la voz a texto), consultada el 29/11/2026: Container Apps, Azure Database for PostgreSQL Flexible Server (B1MS y almacenamiento), Virtual Machines B2s, NV12ads A10 v5 y NC4as T4 v3, Azure Speech S1.
- Costo por turno de la IA: medición propia del 26/11/2026 con los precios de la página de precios de Anthropic consultada el 24/11/2026.
- Tipo de cambio: MXN 18.50 por dólar, como en el documento del 27/11 (FIX de Banxico del 17/11/2026: 18.4677).
- Ley Federal de Protección de Datos Personales en Posesión de los Particulares, [texto vigente de la Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf) (DOF 20/03/2025, última reforma DOF 14/11/2025), consultado el 29/11/2026.


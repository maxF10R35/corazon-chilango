/**
 * Todo texto visible de la app vive aquí (CLAUDE.md §3, regla 7).
 * Revisión: python ../tools/check_lenguaje.py src  ·  pruebas: __tests__/copy.test.ts
 * Trato de "usted" a la persona mayor (y en las pantallas de entrada, que ella también usa).
 * Los textos fijos de docs/04 §4 se copian tal cual; la prueba los compara con el documento.
 */

export const APP_NAME = 'Corazón Chilango';
export const ASSISTANT_NAME = 'Cochi';
/** Nombre visible de Coordinación (decisión del usuario, 29/11): en un solo lugar, como APP_NAME. */
export const COORDINACION_NAME = 'Coordinación CC';

/** Estados válidos de una alerta (CLAUDE.md §4). No se agregan estados. */
export const ESTADOS_ALERTA = [
  'Nueva',
  'Notificada',
  'En revisión',
  'Atendida',
  'Descartada',
  'Sin respuesta',
  'Pendiente de seguimiento humano',
  'Cerrada por revocación',
] as const;
export type EstadoAlerta = (typeof ESTADOS_ALERTA)[number];

export const copy = {
  comun: {
    leyenda: 'Resultado experimental. No es un diagnóstico.',
    cargando: 'Cargando…',
    reintentar: 'Intentar de nuevo',
    entendido: 'Entendido',
    cancelar: 'Cancelar',
    si: 'Sí',
    no: 'No',
    volver: 'Volver',
    /** P22 (#56): deslizar hacia abajo. Aprobados en /revisar-lenguaje (28/11). */
    actualizar: 'Deslice hacia abajo para actualizar',
    actualizando: 'Actualizando…',
  },

  /** docs/04 §1 y §4. El SOS abre el marcador; la app no llama ni monitorea. */
  sos: {
    boton: 'SOS',
    etiqueta: 'SOS: abrir el marcador del teléfono con el 911',
    titulo: 'SOS · 911',
    aviso: 'Llame al 911 desde su teléfono. {app} no monitorea esta llamada.',
    numero: 'Número de emergencias: 911',
    sinMarcador: 'Si su teléfono no abrió el marcador, marque el 911 directamente.',
  },

  escuchar: {
    boton: 'Escuchar',
    detener: 'Detener',
    etiqueta: 'Escuchar en voz alta: {tema}',
    etiquetaDetener: 'Detener la lectura en voz alta',
    /** Sin voz en español en el aparato no se usa una voz de red (auditoría de privacidad de P10). */
    sinVozLocal: 'En este aparato no hay una voz en español que funcione sin internet, así que {asistente} solo escribe.',
  },

  encabezado: {
    altoContraste: 'Alto contraste',
  },

  /** Hora del reloj simulado (P09): en todas las pantallas cuando la API está en modo demo; abre el Panel. */
  horaDemo: {
    etiqueta: 'Hora de demo: {hora}',
    abrir: 'Hora de demo: {hora}. Abrir el Panel de demo',
  },

  /** Panel de demo (P09, docs/04 §3). Solo existe con la API en modo demo; todo es simulado. */
  panel: {
    intro: 'Herramientas para la demostración. Todo es simulado y con datos ficticios.',
    reloj: 'Reloj de la demo',
    ahora: 'Ahora es {hora}',
    relojAyuda: 'El reloj solo avanza con estos botones. Al avanzar se revisan los plazos de las alertas.',
    adelantar: {
      1: '+1 h',
      24: '+24 h',
      72: '+3 días',
    },
    adelantarEtiqueta: 'Adelantar el reloj {cuanto}',
    proximo: 'Ir al próximo vencimiento',
    proximoAyuda: 'Adelanta el reloj hasta que vence el plazo de la siguiente alerta',
    sinVencimientos: 'No hay alertas con plazo por vencer.',
    sinCambios: 'Ninguna alerta cambió.',
    unCambio: 'Se registró 1 cambio en las alertas.',
    variosCambios: 'Se registraron {n} cambios en las alertas.',
    usuarios: 'Cambiar de usuario',
    usuariosAyuda: 'Entra directo como otra persona de prueba, sin pasar por la pantalla de entrada.',
    grupos: {
      persona_mayor: 'Personas mayores',
      familiar: 'Familiares',
      coordinacion: 'Coordinación',
    },
    enUso: 'En uso',
    cambiarA: 'Entrar como {etiqueta}',
    irEntrada: 'Ir a la pantalla de entrada',
    reiniciar: 'Reiniciar datos',
    reiniciarAyuda: 'Vuelve a cargar los datos de prueba y regresa el reloj a la hora de inicio.',
    reiniciarConfirmar: {
      titulo: '¿Reiniciar los datos de la demo?',
      mensaje:
        'Se borra lo que se hizo en la demo (pláticas, alertas y contactos nuevos) y el reloj vuelve al inicio. El cambio es para todas las personas que usan esta demo.',
      confirmar: 'Sí, reiniciar los datos',
      cancelar: 'Cancelar',
    },
    reiniciado: 'Datos reiniciados. Ahora es {hora}.',
    /** Bitácora (docs/05, escenarios 1 a 3): solo lo que se guarda; nunca el texto de una plática. */
    bitacora: {
      titulo: 'Bitácora',
      nota: 'Solo lo que el sistema guarda. El texto de las pláticas no se guarda en ningún lado.',
      queMostrar: 'Qué mostrar',
      queAlerta: 'De qué alerta',
      vistas: {
        alertas: 'Eventos de alertas',
        sesiones: 'Pláticas',
        tecnicos: 'Eventos técnicos',
      },
      todas: 'Todas las alertas',
      filtro: 'Alerta {id} · {regla} · {persona}',
      evento: '{fecha} · Alerta {id} · {regla} · {persona}',
      creada: 'Se creó como «{a}»',
      cambio: '{de} → {a}',
      sinCambio: 'Sigue en «{a}»',
      quien: '{actor}: {motivo}',
      actores: {
        sistema: 'Sistema',
        coordinacion: 'Coordinación',
      },
      sinEventos: 'Todavía no hay eventos de alertas.',
      platica: '{fecha} · {persona} · {duracion}',
      minutos: '{n} min',
      menosDeUnMinuto: 'menos de 1 min',
      version: 'Versión {version}',
      experimental: 'Versión {version} · experimental',
      consentimiento: 'Consentimiento aplicado: {si}',
      reglaNinguna: 'Regla de alerta: 0 (ninguna)',
      reglaAlerta: 'Regla de alerta: {regla} · alerta {id}',
      aperturaCierre: 'Al empezar: {apertura} · al terminar: {cierre}',
      malestar: 'Mencionó malestar físico (solo sí o no)',
      corregida: 'La persona dijo «No era así»',
      verTodas: 'Ver las {n} pláticas',
      sinPlaticas: 'Todavía no hay pláticas guardadas.',
      tecnico: '{fecha} · {persona}',
      tipos: {
        sesion_sin_consentimiento: 'Plática sin consentimiento vigente: no se guardó nada de ella',
        solicitud_acceso: 'Solicitud de acceso de un familiar',
        historial_borrado: 'La persona borró su historial de señales',
      } as Record<string, string>,
      sinTecnicos: 'Todavía no hay eventos técnicos.',
    },
    /** Enlaces de activación simulados (docs/09 §2): en la demo no se envían correos. */
    enlaces: {
      titulo: 'Enlaces de activación',
      nota: 'Correos simulados: en la demo no se envía ningún correo. Cada enlace sirve una sola vez y tiene fecha de vencimiento.',
      para: 'Para {nombre} ({correo})',
      deQuien: 'Contacto de {persona} ({parentesco})',
      estados: {
        sin_usar: 'Sin usar',
        usado: 'Ya se usó',
        vencido: 'Venció',
      },
      activar: 'Activar y entrar como {nombre}',
      yaNoSirve: 'Ese enlace ya se usó o ya venció.',
      sinEnlaces: 'No hay enlaces. Aparecen cuando alguien da de alta un contacto nuevo.',
    },
    /** Escenario 8, paso 1: pospuesto por el hallazgo 4 (decisión del equipo en P09). */
    ficha: {
      titulo: 'Ficha de conversación',
      generar: 'Generar propuesta de ficha',
      pendiente:
        'Pendiente de decisión del equipo: si se guardan o no los rasgos que propone la IA antes de que la persona los confirme (hallazgo 4). Mientras tanto, la ficha usa los rasgos de la semilla.',
    },
  },

  /** Pantallas de entrada (docs/04 §3, puntos 1 y 2). Autenticación simulada: se elige un usuario de prueba. */
  entrada: {
    pasoPerfil: 'Paso 1 de 2: Su perfil',
    tituloPerfil: '¿Quién va a usar esta aplicación?',
    subtituloPerfil: 'Elija una opción para adaptar la pantalla a sus necesidades.',
    elegir: 'Elegir este perfil',
    etiquetaElegir: 'Elegir el perfil: {perfil}',
    perfiles: {
      persona_mayor: {
        titulo: 'Soy persona mayor',
        marca: 'Letra grande y voz',
        descripcion: 'Letra y botones grandes, y lectura en voz alta.',
      },
      familiar: {
        titulo: 'Soy familiar o persona cuidadora',
        marca: 'Seguimiento',
        descripcion: 'Alertas y resumen semanal de la persona que acompaña.',
      },
      coordinacion: {
        titulo: COORDINACION_NAME,
        marca: 'Coyoacán',
        descripcion: 'Seguimiento humano cuando nadie de la familia responde a una alerta.',
      },
    },
    notaPerfil: 'Podrá cambiar de perfil o activar el alto contraste en cualquier momento.',
    panelDemo: 'Panel de demo',
    panelDemoAyuda: 'Herramientas de la demostración: reloj simulado, bitácora y cambio rápido de usuario',
    /** P18: aprobados el 27/11. */
    administracion: 'Administración',
    administracionAyuda: 'Para el equipo técnico: estado del sistema, interruptores y cifras de uso',
    /** P17: en la app instalada, a qué computadora se conecta. Aprobados el 26/11. */
    servidor: {
      boton: 'Servidor',
      botonEtiqueta: 'Servidor: {url}',
      ayuda: 'La computadora a la que se conecta la app',
      titulo: 'Conectar con el servidor',
      intro:
        'Escriba la dirección de la computadora donde corre {app}. Debe estar en la misma red Wi-Fi que este teléfono.',
      etiqueta: 'Dirección del servidor',
      ejemplo: 'http://192.168.1.50:8000',
      actual: 'Ahora se conecta a: {url}',
      probar: 'Probar y guardar',
      probando: 'Probando la conexión…',
      listo: 'Conectado. La dirección quedó guardada; ya puede elegir quién usará la app.',
      fallo:
        'No pudimos conectarnos a {url}. Revise que este teléfono y la computadora estén en el mismo Wi-Fi y que la dirección esté bien escrita.',
      invalida: 'Escriba una dirección como http://192.168.1.50:8000.',
      volver: 'Volver',
    },
    pasoEntrar: 'Paso 2 de 2: Entrar',
    tituloEntrar: 'Iniciar sesión en {app}',
    telefono: 'Número de teléfono',
    telefonoEjemplo: '55 0000 0000', // P22: sin +52
    telefonoNota: 'Solo de muestra: en esta demostración no se escribe ni se envía ningún número.',
    telefonoLector: '{telefono}: {ejemplo}. {nota}',
    simulado: 'Acceso simulado con datos ficticios',
    simuladoDetalle: 'Elija una persona de prueba. Los nombres, teléfonos y datos son inventados.',
    elegirUsuario: 'Elegir usuario de prueba',
    entrarComo: 'Entrar como {etiqueta}',
    sinUsuarios: 'No hay usuarios de prueba para este perfil.',
    cambiarPerfil: 'Cambiar de perfil',
    temaAyuda: 'ayuda para entrar',
    ayuda:
      'Para entrar, toque su nombre en la lista de usuarios de prueba. Si eligió otro perfil por error, toque «Cambiar de perfil».',
  },

  navegacion: {
    inicio: 'Inicio',
    platicar: 'Platicar',
    miFamilia: 'Mi familia',
    conversacion: 'Platicar con {asistente}',
    ajustes: 'Ajustes',
    seguimiento: 'Seguimiento',
    alertas: 'Alertas',
    panelFamiliar: 'Panel', // P19: antes «Resumen»
    contactos: 'Contactos',
    pendientes: 'Pendientes',
    cuenta: 'Cuenta',
    panel: 'Panel de demo',
    perfil: 'Su perfil',
    entrar: 'Entrar',
  },

  inicio: {
    saludo: '¡Hola, {nombre}!',
  },

  /** Pantalla A · Platicar (docs/04 §3, punto 4). */
  platicar: {
    pregunta: '¿Qué desea hacer hoy?',
    toqueYHable: 'Toque y hable',
    toqueEtiqueta: 'Toque y hable: platicar con {asistente}',
    estados: {
      lista: 'Lista para escucharle',
      escuchando: 'Escuchando', // solo con el micrófono abierto (docs/04 §3, punto 4)
      escribiendo: 'Escribiendo', // sin micrófono: la persona escribe o toca una frase
      pensando: 'Pensando',
    },
    recordatorio: 'Próximo recordatorio',
    recordatorioLinea: '{hora} · {medicamento}',
    manana: 'Mañana',
    yaMeLaTome: 'Ya me la tomé',
    yaMeLaTomeEtiqueta: 'Ya me tomé {medicamento}',
    confirmada: 'Ya la confirmó hoy',
    entendido: 'Entendido',
    bannerCoordinacion: COORDINACION_NAME,
  },

  /** Plática con Cochi (docs/04 §3, punto 5). Las respuestas de Cochi vienen del guion por la API. */
  conversacion: {
    sinGuardar: 'Hoy no se guardará nada.',
    /** P18: cuando en esta plática hay IA (Cochi o la señal). Aprobado por el equipo el 26/11. */
    avisoIA: 'En esta plática, {asistente} usa inteligencia artificial.',
    avisoIAEtiqueta: 'En esta plática, {asistente} usa inteligencia artificial. Toque para saber qué pasa con lo que platica.',
    avisoIACerrar: 'Cerrar',
    vozDeCochi: 'Voz de {asistente}',
    burbujaCochi: '{asistente} dice: {texto}',
    burbujaPersona: 'Usted dijo: {texto}',
    ultimoDeCochi: 'lo último que dijo {asistente}',
    escribir: 'Escriba aquí lo que quiere decir',
    ejemplo: 'Escriba o toque una frase',
    enviar: 'Enviar',
    frases: 'O toque una frase:',
    verFrases: 'Ver frases sugeridas',
    ocultarFrases: 'Ocultar frases sugeridas',
    terminar: 'Terminar plática',
    volver: 'Volver a Platicar',
    terminada: 'Esta plática ya terminó.',
    otraPlatica: 'Empezar otra plática',
    /** Plática por voz (P15, docs/04 §3–4). Revisados con /revisar-lenguaje el 26/11. */
    microfono: {
      hablar: 'Toque y hable',
      hablarEtiqueta: 'Toque y hable: dígale algo a {asistente}',
      escuchando: 'Escuchando · Toque para terminar',
      escuchandoEtiqueta: 'Escuchando. Toque cuando termine de hablar',
      permisoTitulo: 'Usar el micrófono',
      antes:
        'Para escucharle necesito usar el micrófono. Solo escucho mientras el botón dice «Escuchando»; tóquelo para terminar.',
      usar: 'Usar el micrófono',
      ahoraNo: 'Ahora no',
      sinMicrofono: 'Aquí no puedo usar el micrófono. Puede escribir o tocar una frase.',
      sinPermiso:
        'No tengo permiso para usar el micrófono. Puede escribir o tocar una frase, o dar el permiso en los ajustes de su teléfono o navegador.',
      noAbrio: 'No pude abrir el micrófono. Intente otra vez, o escriba o toque una frase.',
      /** Por `motivo` de la API (`MotivoVoz`); «noCapto» es cuando la grabación llegó vacía a la app. */
      errores: {
        sin_voz: 'No le escuché bien. ¿Me lo repite? Toque y hable otra vez.',
        noCapto: 'No le escuché bien. ¿Me lo repite? Toque y hable otra vez.',
        audio_invalido: 'No pude oír la grabación. Toque y hable otra vez.',
        audio_largo: 'La grabación fue muy larga. ¿Me lo dice en partes más cortas?',
        voz_no_disponible: 'Ahora no puedo escucharle. Puede escribir o tocar una frase.',
      },
      /** La pregunta del sistema en iOS (app.config.ts). */
      permisoSistema: 'Para escucharle cuando toca «Toque y hable». Su voz no se guarda.',
    },
  },

  /** Botón de crisis (D8): Línea de la Vida, gratuita (docs/04 §3, punto 5). */
  crisis: {
    etiqueta: 'Hablar con alguien ahora: llamar a la Línea de la Vida, 800 911 2000',
    numero: 'Línea de la Vida: 800 911 2000',
    sinMarcador: 'Si su teléfono no abrió el marcador, marque el 800 911 2000.',
  },

  /** Mi familia (docs/04 §3, punto 6; D10, D11). */
  miFamilia: {
    titulo: 'Mi familia',
    intro: 'Su familia en la app, en el orden en que les aviso.',
    familiar: '{nombre} · {parentesco}',
    primero: 'Le aviso primero',
    despues: 'Le aviso en el lugar {orden}',
    sinFamiliares: 'Todavía no tiene a nadie de su familia en la app.',
    pendienteActivar: '{nombre} todavía no activa su cuenta.',
    activoCuenta: '{nombre} ya activó su cuenta. ¿Quiere que vea cómo ha estado?',
    ahoraNo: 'Ahora no',
    autorizado: 'Listo, {nombre} ya podrá ver cómo ha estado.',
    solicitudes: 'Solicitudes',
    pidioVer: '{nombre} ({parentesco}) pidió ver su resumen.',
    aprobar: 'Aprobar',
    aprobarEtiqueta: 'Aprobar a {nombre}',
    rechazar: 'Rechazar',
    rechazarEtiqueta: 'Rechazar a {nombre}',
    agregar: 'Agregar a alguien de su familia',
    agregado:
      'Listo. Le mandamos a {nombre} un enlace para activar su cuenta. Cuando lo haga, le preguntaré si quiere que vea cómo ha estado.',
    /** P21 (modo real): no se manda enlace; se comparte el código. Aprobado en /revisar-lenguaje (28/11). */
    agregadoCodigo:
      'Listo, {nombre} quedó en su lista. Compártale el código de abajo para que entre. Cuando lo haga, le preguntaré si quiere que vea cómo ha estado.',
    pedir: 'Pedir a {principal} que agregue a alguien',
    /** P22 (#55): llamar o pedir que le llamen. Aprobados en /revisar-lenguaje (28/11). */
    llamar: 'Llamar a {nombre}',
    llamarEtiqueta: 'Llamar a {nombre} al {telefono}',
    pedirLlamada: 'Pedir a {nombre} que me llame',
    confirmarLlamada: {
      titulo: '¿Le pido a {nombre} que le llame?',
      mensaje: 'Solo le digo que usted quiere que le llame; nada más.',
      confirmar: 'Sí, pedirlo',
      cancelar: 'No',
    },
    llamadaPedida: 'Listo, le avisé a {nombre} que le llame.',
    llamadaSinPermiso: 'Para pedirle a {nombre} que le llame, active «Compartir con mi familia» en sus permisos.',
    pedirNombre: 'Nombre o apodo de la persona',
    pedirAyuda: 'Escriba solo el nombre o el apodo, por ejemplo: Fer.',
    pedirBoton: 'Pedírselo a {principal}',
    pedirConfirmar: {
      titulo: 'Pedir que agreguen a alguien',
      mensaje: '¿Le pido a {principal} que agregue a {nombre}?',
      confirmar: 'Sí, pedírselo',
      cancelar: 'Cancelar',
    },
    pedido: 'Listo, le pedí a {principal} que agregue a {nombre}. Cuando quede, le pregunto si quiere que vea cómo ha estado.',
    pedirNecesita: 'Para pedirlo, active «Compartir con mi familia» en Ajustes → Permisos.',
  },

  /** «Estoy de viaje» (docs/01 §3): mientras dure no se avisa por tres días sin platicar. */
  viaje: {
    titulo: 'Estoy de viaje',
    explicacion: 'Mientras esté de viaje, no le aviso a su familia si pasan tres días sin platicar. Dura como máximo 2 semanas.',
    activa: 'Estoy de viaje hasta el {fecha}.',
    inactiva: 'No tiene una pausa activa.',
    opciones: { 3: '3 días', 7: '1 semana', 14: '2 semanas' },
    quitar: 'Ya regresé: quitar la pausa',
  },

  /** «Mis señales»: cada plática con su señal; la persona puede decir «No era así». */
  senales: {
    titulo: 'Mis señales',
    intro: 'Así me pareció que se sentía en cada plática. Si no era así, dígamelo y no contará.',
    vacio: 'Todavía no hay señales guardadas.',
    linea: '{senal} · confianza {confianza}',
    etiquetas: {
      tranquilidad: 'Tranquilidad',
      'alegría': 'Alegría',
      nostalgia: 'Nostalgia',
      tristeza: 'Tristeza',
      soledad: 'Soledad',
      inquietud: 'Inquietud',
      enojo: 'Enojo',
      inconcluso: 'Señal inconclusa',
    } as Record<string, string>,
    confianzas: { baja: 'baja', media: 'media', alta: 'alta' },
    noEraAsi: 'No era así',
    noEraAsiEtiqueta: 'No era así: plática del {fecha}',
    corregida: 'Usted dijo que no era así.',
    confirmarNoEraAsi: {
      titulo: 'No era así',
      mensaje: 'Esta plática ya no contará en su resumen ni en los avisos a su familia.',
      confirmar: 'Sí, no era así',
      cancelar: 'Cancelar',
    },
  },

  /** «Así me gusta platicar» (D11): solo lo confirmado llega a Cochi; la persona puede borrar cualquier rasgo. */
  ficha: {
    titulo: 'Así me gusta platicar',
    intro: 'Esto es lo que sé de cómo le gusta platicar. Solo uso lo que usted me confirmó.',
    vacio: 'Todavía no hay nada aquí.',
    campos: {
      nombre_preferido: 'Cómo le llamo',
      trato: 'Cómo le hablo',
      estilo: 'Cómo le gusta platicar',
      diccionario_personal: 'Palabras suyas',
      temas_que_alegran: 'Temas que le alegran',
      temas_sensibles: 'Temas que prefiere no tocar',
      habitual: 'De qué platica seguido',
      preferencias: 'Sus preferencias',
    } as Record<string, string>,
    tratos: { usted: 'De usted', 'tú': 'De tú' } as Record<string, string>,
    rasgo: '{campo}: {valor}',
    porConfirmar: 'Por confirmar',
    pregunta: '¿Es así? {campo}: «{valor}».',
    borrar: 'Borrar',
    borrarEtiqueta: 'Borrar: {campo}',
    /** P20 (#44): la persona agrega algo y queda confirmado. Aprobados en /revisar-lenguaje (28/11). */
    agregar: 'Agregar algo',
    agregarPregunta: '¿Qué quiere contarme?',
    escribir: 'Escriba aquí: {campo}', // también en «Proponer algo» del familiar
    agregarAyuda: 'Escríbalo con sus palabras. Solo lo tomo en cuenta cuando platiquemos.',
    agregado: 'Listo, lo voy a tomar en cuenta cuando platiquemos.',
    guardar: 'Guardar',
    confirmarBorrar: {
      titulo: 'Borrar de su ficha',
      mensaje: 'Ya no lo voy a tomar en cuenta cuando platiquemos.',
      confirmar: 'Sí, borrar',
      cancelar: 'Cancelar',
    },
  },

  /**
   * Familiar (docs/04 §3, puntos 7 y 8). Trato de usted, como en el resto de la app (decisión del equipo en P08).
   * Sin semáforo, puntajes ni porcentajes (docs/04 §1 y §2): señales descriptivas y la leyenda fija.
   */
  familiar: {
    sinPersonas: 'Todavía no acompaña a ninguna persona en la app.',
    elegirPersona: '¿A quién quiere ver?',
    verA: 'Ver a {alias}',
    cambiarPersona: 'Ver a otra persona',
    pendiente: 'Su solicitud está pendiente',
    pendienteDetalle: 'Cuando {nombre} le dé acceso, aquí verá los avisos que le lleguen.',
    sinAcceso: 'Ya está en la lista de {nombre}. Cuando le dé acceso, lo verá aquí.',
    llamar: 'Llamar a {nombre}',
    llamarEtiqueta: 'Llamar a {nombre} al {telefono}',
    ultimaPlatica: 'Última plática: {fecha}',
    sinPlaticaSemana: 'Sin pláticas esta semana',
    semana: 'Esta semana',
    sinPlatica: 'Sin plática',
    dia: '{dia}: {senal}',
    resumen: 'Señales de {senal} en {dias} de {de} días · confianza {confianza}',
    sinResumen: 'Todavía no hay señales esta semana.',
    diasConPlatica: 'Días con plática: {dias} de {de}',
    alertasPendientes: 'Alertas pendientes: {n}',
    leAyudo: 'La plática le ayudó en {ayudo} de {de} pláticas',
    leAyudoDeUna: 'La plática le ayudó en {ayudo} de 1 plática',
    leAyudoDetalle:
      'Pláticas que empezaron con señales de tristeza, soledad, inquietud o enojo y terminaron con señales de tranquilidad, alegría o nostalgia.',
    habitual: 'Comparado con su semana habitual',
    habitualMas: 'Más días con señales de {senal}: {esta} esta semana; de costumbre, {habitual}.',
    habitualMenos: 'Menos días con señales de {senal}: {esta} esta semana; de costumbre, {habitual}.',
    habitualMasMalestar: 'Más días en que mencionó algún malestar: {esta} esta semana; de costumbre, {habitual}.',
    habitualMenosMalestar: 'Menos días en que mencionó algún malestar: {esta} esta semana; de costumbre, {habitual}.',
    habitualSinCambios: 'Una semana parecida a las de costumbre.',
    habitualPronto: 'La comparación con su semana habitual aparece cuando haya 14 días con plática.',
    malestar: 'algún malestar',
    tomasHoy: 'Tomas confirmadas hoy: {confirmadas} de {programadas}',
    apoyo: 'Solicitar apoyo humano',
    apoyoAyuda: `${COORDINACION_NAME} toma el aviso abierto y puede llamarle a {nombre} en su horario de atención.`,
    apoyoSinAlerta: 'Disponible cuando haya un aviso abierto.',
    apoyoConfirmar: {
      titulo: 'Solicitar apoyo humano',
      mensaje:
        `${COORDINACION_NAME} tomará el aviso abierto de {nombre} y podrá llamarle en su horario de atención. ¿Lo solicita?`,
      confirmar: 'Sí, solicitar apoyo',
      cancelar: 'Cancelar',
    },
    apoyoListo: `Listo: ${COORDINACION_NAME} ya tiene el aviso.`,
    apoyoNoSePudo: 'No se pudo: {nombre} no autorizó el aviso a Coordinación, o ya no hay un aviso abierto.',
  },

  /** B · Alertas del familiar (docs/04 §3, puntos 7 y 8d). Estados válidos con texto + ícono; niveles en lenguaje simple. */
  alertas: {
    titulo: 'Alertas',
    vacio: 'No hay alertas de {nombre}.',
    motivos: {
      R1: 'Pidió que le llamaran',
      R2: 'Varias pláticas con señales de soledad o tristeza',
      R3: 'Lleva 3 días sin platicar',
      R4: 'Dijo algo que preocupa',
      R5: 'Pidió agregar a {contacto} a su lista',
      R5SinNombre: 'Pidió agregar a alguien a su lista',
    },
    verAlerta: 'Ver la alerta: {motivo}',
    laTiene: 'La tiene: {nombre}',
    laTieneCoordinacion: `La tiene: ${COORDINACION_NAME}`,
    sinAsignar: 'Sin asignar',
    venceEn: 'Vence en {tiempo}',
    vencio: 'Ya venció el plazo',
    cerrada: 'Se cerró el {fecha}',
    horas: '{h} h',
    horasMinutos: '{h} h {m} min',
    minutos: '{m} min',
    seAviso: 'Se avisó a {nombre} el {fecha}.',
    coordinacion: COORDINACION_NAME,
    historial: 'Lo que ha pasado',
    automatico: 'Aviso automático',
    cambioEstado: '{fecha} · {quien}: {estado}',
    informacion: '{fecha} · {quien}: se agregó información',
    accion: '{fecha} · {quien}: {accion}',
    accionConNota: '{fecha} · {quien}: {accion} — «{nota}»',
    tiposAccion: {
      llame: 'Llamé',
      visite: 'Visité',
      descarte: 'Descarté',
      no_puedo_atender: 'No puedo atender',
      intento_contacto: 'Intento de contacto',
      solicito_apoyo: 'Pidió apoyo humano',
      agregue_contacto: 'Agregó el contacto',
      llamo_911: 'Llamó al 911',
    } as Record<string, string>,
    queHizo: '¿Qué hizo?',
    nota: 'Nota',
    notaAyuda: 'Opcional. Para «Descarté», escriba el motivo.',
    notaFalta: 'Para «Descarté», escriba el motivo en la nota.',
    registrado: 'Listo, quedó registrado.',
    noPuedoConfirmar: {
      titulo: 'No puedo atender',
      mensaje: 'La alerta pasará a quien sigue. Usted podrá seguir viéndola.',
      confirmar: 'Sí, no puedo atender',
      cancelar: 'Cancelar',
    },
    // #69 (prueba del 29/11). Aprobado en /revisar-lenguaje (29/11).
    noPuedoSinTenerla: {
      titulo: 'No puedo atender',
      mensaje: 'La alerta sigue con quien la tiene ahora. Usted podrá seguir viéndola y, si más adelante le tocara, pasará a quien sigue.',
      confirmar: 'Sí, no puedo atender',
      cancelar: 'Cancelar',
    },
    descarteConfirmar: {
      titulo: '¿Descartar la alerta?',
      mensaje: 'Descartar cierra la alerta y ya no pasa a nadie más.',
      confirmar: 'Sí, descartar',
      cancelar: 'Cancelar',
    },
    descarteSiNoPuede: 'Si usted no puede atenderla, mejor toque «No puedo atender».',
    soloLectura: 'Usted marcó que no puede atenderla. Puede seguir viéndola.',
    cerradaLectura: 'Esta alerta ya se cerró.',
    r4Titulo: 'Conviene que hoy le llame',
    r4Guia:
      'Pregúntele cómo está y escúchele sin juzgar. Si está con {nombre} y hay algo con lo que pudiera hacerse daño, póngalo fuera de su alcance. Si hay peligro, llame al 911.',
    r4TrasRevocar: 'Este aviso sigue abierto porque fue por un momento difícil.',
    agregarContacto: 'Agregar contacto',
    agregarContactoAyuda: 'Abre el formulario para agregar a {nombre}',
  },

  /** Coordinación CC (docs/03, docs/04 §3 punto 9, docs/06 §A). Nunca ve tendencia, señales ni ficha. */
  coordinacion: {
    titulo: 'Pendientes de seguimiento humano',
    noEsEmergencia: 'Este servicio no es de emergencia. Si hay peligro, llame al 911.',
    horario: 'Horario de cobertura',
    tramo: '{dias}: de {desde} a {hasta}',
    sinServicio: '{dias}: sin servicio',
    rango: '{desde} a {hasta}',
    dias: {
      1: 'Lunes',
      2: 'Martes',
      3: 'Miércoles',
      4: 'Jueves',
      5: 'Viernes',
      6: 'Sábado',
      7: 'Domingo',
    } as Record<number, string>,
    dentro: 'Ahora: dentro del horario de cobertura.',
    fuera: 'Ahora: fuera del horario de cobertura. Las alertas siguen aquí; hay servicio de nuevo el {cuando}.',
    fueraSinApertura: 'Ahora: fuera del horario de cobertura. Las alertas siguen aquí.',
    vacio: 'No hay alertas pendientes de seguimiento humano.',
    persona: '{nombre} · {id}',
    idSeudonimo: 'ID seudónimo: {id}',
    telefono: 'Teléfono: {telefono}',
    pendienteDesde: 'Pendiente desde el {fecha}',
    // P24 (pieza 4 del docente, #75). Aprobado en /revisar-lenguaje (29/11).
    indicadores: {
      titulo: 'Cómo va el servicio',
      periodo: 'Últimos {dias} días, de todas las personas que le dieron permiso de avisarle. Sin nombres.',
      pocas: 'Aún hay pocas alertas para calcularlo.',
      enPlazo: { titulo: 'Atendidas a tiempo', detalle: 'De las alertas cerradas, las que alguien atendió antes de que venciera su plazo.' },
      cierre: { titulo: 'Tiempo para cerrarlas', detalle: 'En promedio, desde que se crea una alerta hasta que alguien la cierra.' },
      llegan: { titulo: 'Llegan a Coordinación', detalle: 'De las alertas creadas, las que pasaron a Coordinación.' },
      porcentaje: '{valor} %',
      estaSemana: 'Esta semana: {valor}',
      porNivel: '{nivel}: {valor}',
    },
    // #70 (prueba del 29/11). Aprobado en /revisar-lenguaje (29/11).
    laTieneLaFamilia: 'Pasó a {nombre}, de su familia, el {fecha}, porque no se confirmó contacto a tiempo. Usted puede seguir atendiéndola.',
    sinIntentos: 'Sin intentos de contacto todavía',
    unIntento: '1 intento de contacto registrado',
    variosIntentos: '{n} intentos de contacto registrados',
    quedan: 'Quedan {min} min',
    vencioHace: 'El plazo venció hace {min} min',
    abrir: 'Ver y registrar',
    abrirEtiqueta: 'Ver la alerta de {nombre} y registrar lo que hizo',
    inminenteTitulo: 'Atender de inmediato',
    /** Criterio de docs/06 §A («si nadie confirma contacto en 15 min»). 🔎 Validar con especialistas. */
    inminenteGuia:
      'Llame a {nombre}. Si al vencer el plazo nadie ha confirmado contacto con {nombre}, llame al 911 desde su teléfono con el domicilio autorizado y regístrelo aquí. La app no llama sola al 911.',
    domicilio: 'Domicilio de emergencia',
    domicilioAyuda: '{nombre} lo autorizó solo para una llamada al 911 en un momento de crisis.',
    queHizo: '¿Qué hizo?',
    nota: 'Nota',
    notaAyuda: 'Con quién habló, a dónde derivó (Línea de la Vida, servicios de la alcaldía)… Para cerrar la alerta es obligatoria.',
    notaFalta: 'Para marcarla como atendida o descartada, escriba la nota.',
    intento: 'Registré un intento de contacto',
    intentoAyuda: 'La alerta sigue abierta',
    atendida: 'Atendida',
    atendidaAyuda: 'Logré contacto. Cierra la alerta',
    descartada: 'Descartada',
    descartadaAyuda: 'No hacía falta seguimiento. Cierra la alerta',
    llamo911: 'Registré llamada al 911',
    llamo911Ayuda: 'La alerta sigue abierta',
    llamo911Confirmar: {
      titulo: '¿Registrar la llamada al 911?',
      mensaje: 'Queda en la bitácora con la hora. La alerta sigue abierta hasta que la marque como atendida o descartada.',
      confirmar: 'Sí, registrar la llamada',
      cancelar: 'Cancelar',
    },
    intentoRegistrado: 'Intento registrado. La alerta sigue abierta.',
    llamadaRegistrada: 'Llamada al 911 registrada. La alerta sigue abierta.',
    cerrada: 'Listo: la alerta de {nombre} quedó como «{estado}» el {fecha}.',
    cerradaDetalle: 'Ya no aparece en sus pendientes. Su historial queda en la bitácora.',
    volver: 'Volver a pendientes',
  },

  /** Contactos del familiar principal (D10, docs/09 §1–2). */
  contactos: {
    titulo: 'Contactos de {nombre}',
    intro: 'En este orden pasa un aviso cuando nadie responde a tiempo.',
    orden: 'Se avisa en el lugar {orden}',
    primero: 'Primera persona a la que se avisa',
    estados: {
      autorizado: 'Recibe avisos',
      aceptado: 'Activó su cuenta; falta que {nombre} le dé acceso',
      invitado: 'Todavía no acepta ser contacto', // P24: también puede ya tener cuenta (#73). Aprobado en /revisar-lenguaje (29/11)
      solicitud_pendiente: 'Pidió ver el resumen; {nombre} decide',
      revocado: 'Sin acceso',
    } as Record<string, string>,
    familiar: '{nombre} · {parentesco}',
    agregar: 'Agregar contacto',
    altaTitulo: 'Agregar a alguien',
    altaIntro: 'Le mandamos un enlace para activar su cuenta. Entra sin acceso: {nombre} decide si puede ver cómo ha estado.',
    paraSolicitud: '{nombre} pidió agregar a esta persona.',
    apodos: 'Apodos (separados por comas)',
    apodosAyuda: 'Para que {asistente} sepa a quién se refiere {nombre}. Por ejemplo: Fer, Ferchis.',
    listo: 'Listo. Le mandamos a {contacto} un enlace para activar su cuenta. {nombre} decidirá si puede ver cómo ha estado.',
    /** P21 (modo real). Aprobados en /revisar-lenguaje (28/11). */
    listoCodigo: 'Listo, {contacto} quedó en la lista. Compártale el código de abajo para que entre. {nombre} decidirá si puede ver cómo ha estado.',
    altaIntroCodigo: 'Al agregarlo verá un código para compartirle. Entra sin acceso: {nombre} decide si puede ver cómo ha estado.',
    // P24 (#73, #74). Aprobado en /revisar-lenguaje (29/11).
    errores: {
      ya_en_su_lista: 'Ese teléfono ya está en la lista.',
      telefono_en_uso: 'Ese teléfono ya es de otro contacto. Revise el número.',
      tiene_cuenta: 'Ese contacto ya tiene cuenta: su teléfono lo cambia en su propia app.',
    } as Record<string, string>,
    corregirTelefono: 'Corregir su teléfono',
    corregirTelefonoEtiqueta: 'Corregir el teléfono de {contacto}',
    telefonoNuevo: 'Teléfono nuevo de {contacto}',
    guardarTelefono: 'Guardar teléfono',
    telefonoCorregido: 'Listo, el teléfono de {contacto} quedó corregido.',
  },

  /** P24 (#73): otra persona lo agregó como contacto. Aprobado en /revisar-lenguaje (29/11). */
  invitaciones: {
    titulo: 'Quieren tenerle como contacto',
    detalle: '{nombre} quiere que usted sea su contacto ({parentesco}). Si acepta, {nombre} decide después qué puede ver usted.',
    aceptar: 'Aceptar',
    aceptarEtiqueta: 'Aceptar ser contacto de {nombre}',
    noAceptar: 'No aceptar',
    noAceptarEtiqueta: 'No aceptar ser contacto de {nombre}',
    confirmarNo: {
      titulo: '¿No aceptar a {nombre}?',
      mensaje: 'No será su contacto. Si cambia de opinión, {nombre} puede volver a agregarle.',
      confirmar: 'No aceptar',
      cancelar: 'Cancelar',
    },
    aceptada: 'Listo. Cuando {nombre} le dé acceso, aparecerá aquí.',
    noAceptada: 'Listo, no será contacto de {nombre}.',
  },

  /** P24 (#74): el familiar cambia su propio teléfono. Aprobado en /revisar-lenguaje (29/11). */
  miTelefono: {
    titulo: 'Mi teléfono',
    ayuda: 'Las personas que le tienen en su lista lo usan para llamarle. Escriba los 10 dígitos.',
    guardar: 'Guardar mi teléfono',
    listo: 'Listo, su teléfono quedó cambiado.',
  },

  /** Ficha de conversación para el familiar principal (D11, docs/09 §3): editar o descartar lo propuesto. */
  fichaFamiliar: {
    titulo: 'Cómo le gusta platicar a {nombre}',
    abrir: 'Cómo le gusta platicar a {nombre}',
    leyenda: '{nombre} confirmará cada rasgo con {asistente}.',
    vacio: 'Todavía no hay nada en su ficha.',
    campos: {
      nombre_preferido: 'Cómo le gusta que le llamen',
      trato: 'Trato',
      estilo: 'Estilo de plática',
      diccionario_personal: 'Palabras suyas',
      temas_que_alegran: 'Temas que le alegran',
      temas_sensibles: 'Temas que prefiere no tocar',
      habitual: 'De qué platica seguido',
      preferencias: 'Preferencias',
    } as Record<string, string>,
    estados: {
      confirmado: 'Lo confirmó {nombre}',
      propuesto: 'Propuesto por {asistente}',
      editado: 'Espera que {nombre} lo confirme',
    } as Record<string, string>,
    editar: 'Editar',
    editarEtiqueta: 'Editar: {campo}',
    guardar: 'Guardar',
    avisoConfirmado: 'Si lo cambia, {nombre} tendrá que confirmarlo de nuevo.',
    /** P20 (#44): el principal propone; {nombre} decide. Aprobados en /revisar-lenguaje (28/11). */
    proponer: 'Proponer algo',
    proponerPregunta: '¿Qué quiere proponer?',
    proponerAyuda: '{nombre} decide si es así. Hasta entonces, {asistente} no lo usa.',
    propuesto: 'Listo: queda pendiente hasta que {nombre} lo confirme.',
    descartar: 'Descartar',
    descartarEtiqueta: 'Descartar: {campo}',
    confirmarDescartar: {
      titulo: 'Descartar',
      mensaje: '{asistente} no lo usará y no se lo preguntará a {nombre}.',
      confirmar: 'Sí, descartar',
      cancelar: 'Cancelar',
    },
  },

  /** «Borrar mi historial» (decisión del equipo en P07): en dos pasos. */
  historial: {
    preguntaTrasRevocar: {
      titulo: 'Su historial',
      mensaje:
        'Su familia ya no verá su resumen. ¿Quiere conservar las señales de sus pláticas o borrarlas? Si las conserva, puede borrarlas después en Ajustes.',
      confirmar: 'Borrar mi historial',
      cancelar: 'Conservar mi historial',
    },
    primerPaso: {
      titulo: 'Borrar mi historial',
      mensaje:
        'Se borrarán las señales de cómo se sintió en sus pláticas. Los avisos a su familia y sus permisos se conservan.',
      confirmar: 'Sí, borrar mi historial',
      cancelar: 'Cancelar',
    },
    segundoPaso: {
      titulo: '¿De verdad quiere borrarlo?',
      mensaje: 'Esto no se puede deshacer.',
      confirmar: 'Sí, borrar',
      cancelar: 'No, conservarlo',
    },
    listo: 'Listo, se borró su historial.',
  },

  ajustes: {
    titulo: 'Ajustes',
    /** P19: pasan aquí desde «Platicar» (decisión del equipo, 27/11). */
    permisosActivos: 'Sus permisos activos',
    sinPermisos: 'Sin permisos activos',
    chips: {
      compartir_familiar: 'Comparte con su familia',
      medicamentos: 'Recordatorios',
      ubicacion: 'Ubicación',
      escalamiento_coordinacion: 'Aviso a Coordinación',
      aviso_en_crisis: 'Aviso en momentos difíciles',
      domicilio_emergencia: 'Domicilio para emergencias',
    },
    dejarDeCompartir: 'Dejar de compartir',
    medicamentos: 'Mis medicamentos',
    medicamentosAyuda: 'Le recuerdo cada uno a su hora',
    permisos: 'Permisos',
    permisosAyuda: 'Qué se comparte y con quién',
    repasar: 'Repasar mis permisos con {asistente}',
    repasarAyuda: '{asistente} le explica cada permiso en voz alta',
    viaje: 'Estoy de viaje',
    senales: 'Mis señales',
    ficha: 'Así me gusta platicar',
    borrarHistorial: 'Borrar mi historial',
    volver: 'Volver',
    /** P15: la voz de Cochi que genera nuestro servicio de voz (Kokoro). Revisados el 26/11. */
    vozCochi: {
      titulo: 'La voz de {asistente}',
      intro: 'Elija cómo quiere que le hable. Al tocar una, la escucha.',
      voces: { dora: 'Voz de mujer', alex: 'Voz de hombre' } as Record<string, string>,
      muestra: 'Hola, soy {asistente}. Así le voy a hablar.',
    },
  },

  /**
   * Permisos (docs/04 §3, punto 3; docs/01 §1 y §7). Las explicaciones las dice Cochi en primera persona, en
   * Ajustes y en la configuración inicial. Dicen también qué avisos salen sin que la persona los pida.
   */
  permisos: {
    titulo: 'Permisos',
    intro: 'Usted decide qué se comparte. Puede cambiarlo cuando quiera.',
    activo: 'Encendido',
    apagado: 'Apagado',
    activoHasta: 'Encendido hasta el {fecha}',
    apagadoDesde: 'Apagado desde el {fecha}',
    vencio: 'Venció el {fecha}. Puede activarlo de nuevo.',
    guardando: 'Guardando…',
    tipos: {
      compartir_familiar: {
        titulo: 'Compartir con mi familia',
        pregunta: '¿Quiere que su familia vea un resumen de cómo se ha sentido?',
        explicacion:
          'Su familia verá un resumen de cómo se ha sentido en nuestras pláticas, nunca lo que me cuenta. También le avisaré cuando usted me lo pida, si en varias pláticas noto tristeza o soledad, o si pasan tres días sin platicar.',
      },
      medicamentos: {
        titulo: 'Recordatorios de medicamentos',
        pregunta: '¿Quiere que le recuerde sus medicamentos?',
        explicacion:
          'Le recuerdo sus medicamentos a la hora, sin dosis. Su familiar principal puede ver si confirmó cada toma.',
      },
      ubicacion: {
        titulo: 'Ubicación',
        pregunta: 'Sobre su ubicación',
        explicacion: 'No uso su ubicación. Este permiso queda apagado.',
      },
      escalamiento_coordinacion: {
        titulo: 'Aviso a Coordinación',
        pregunta: '¿Quiere que avise a Coordinación si nadie de su familia responde?',
        explicacion:
          `Si nadie de su familia responde a un aviso a tiempo, le aviso a ${COORDINACION_NAME} en Coyoacán, que puede llamarle en su horario de atención.`,
      },
      aviso_en_crisis: {
        titulo: 'Aviso en momentos difíciles',
        pregunta: '¿Está de acuerdo en que avise en ese caso?',
        explicacion:
          'Si un día me dice que no quiere vivir, avisaré a su contacto para momentos difíciles (si no tiene, a su familia o a Coordinación) aunque después me pida que no.',
      },
      domicilio_emergencia: {
        titulo: 'Domicilio para emergencias',
        pregunta: '¿Quiere registrar su domicilio para emergencias?',
        explicacion:
          `Solo en un momento difícil muy urgente, si nadie de su familia responde, ${COORDINACION_NAME} podrá ver su domicilio para dárselo al 911. Nadie más lo ve.`,
      },
    },
    confirmarCompartir: {
      titulo: 'Dejar de compartir',
      mensaje:
        'Su familia dejará de ver su resumen y los avisos abiertos se cerrarán. Un aviso por un momento difícil sigue abierto hasta que alguien lo atienda. Puede volver a activarlo cuando quiera.',
      confirmar: 'Sí, dejar de compartir',
      cancelar: 'Seguir compartiendo',
    },
    confirmarCrisis: {
      titulo: 'Quitar el aviso en momentos difíciles',
      mensaje: 'Si un día me dice que no quiere vivir, no podré avisar a nadie. ¿De verdad quiere quitarlo?',
      confirmar: 'Sí, quitar el aviso',
      cancelar: 'Mantener el aviso',
    },
    domicilio: {
      etiqueta: 'Su domicilio',
      ayuda: 'En la demostración escriba un domicilio inventado.',
      ejemplo: 'Calle Ficticia 44, Col. Ejemplo, Coyoacán',
      registrado: 'Domicilio registrado: {domicilio}',
      falta: 'Todavía no hay un domicilio registrado.',
      escribir: 'Escribir domicilio',
      cambiar: 'Cambiar domicilio',
      guardar: 'Guardar domicilio',
    },
    contacto: {
      titulo: 'Contacto para momentos difíciles',
      pregunta: '¿A quién le aviso primero si un día me dice que no quiere vivir?',
      explicacion:
        `Es la primera persona a la que aviso en ese caso. Puede ser alguien de su familia o ${COORDINACION_NAME}.`,
      ninguno: 'Nadie por ahora',
      coordinacion: COORDINACION_NAME,
      coordinacionNecesita: 'Para elegir a Coordinación, active primero el aviso a Coordinación.',
      familiar: '{nombre} ({parentesco})',
      // #72 (prueba del 29/11). Aprobado en /revisar-lenguaje (29/11).
      despues: 'Su familia aparecerá aquí cuando usted la autorice. Puede cambiarlo cuando quiera en Ajustes, en Permisos.',
      ofrecer: {
        titulo: '¿Quiere que {nombre} sea su contacto para momentos difíciles?',
        mensaje: 'Es a quien le aviso primero si un día me dice que no quiere vivir. Puede cambiarlo cuando quiera en Ajustes, en Permisos.',
        confirmar: 'Sí',
        cancelar: 'Ahora no',
      },
      ofrecerListo: 'Listo: {nombre} ya puede ver cómo ha estado y es su contacto para momentos difíciles.',
    },
    voz: {
      titulo: 'Qué pasa con lo que platica',
      texto:
        'Cuando usted habla, su voz viaja a nuestro servidor solo para convertirla en texto; ahí se borra al terminar el turno y no se guarda. Mi voz también la produce nuestro servidor, sin servicios de otras empresas; si no está disponible, uso la voz de su teléfono o computadora. Lo que usted dice o escribe se usa solo durante la plática y luego se borra: {app} guarda solo la fecha, cuánto duró, una señal experimental de cómo se sintió y si mencionó algún malestar (sí o no); nunca sus palabras ni su voz. Cuando la conversación con inteligencia artificial está activa, el texto de cada turno se envía a Anthropic (Claude) solo para que yo pueda responderle, con los nombres cambiados y sin datos que le identifiquen. Si no está activa, le respondo con frases preparadas.',
    },
  },

  /** Panel del familiar (P19, docs/04 §3 punto 8; #39, #40). Solo conteos de días: sin puntajes, porcentajes ni
   * escalas (docs/04 §1). Aprobados en /revisar-lenguaje (28/11). */
  panelFamiliar: {
    periodo: '¿Qué periodo quiere ver?',
    dosSemanas: '2 semanas',
    cuatroSemanas: '4 semanas',
    verTexto: 'Ver en texto',
    ocultarTexto: 'Ocultar el texto',
    verTextoDe: 'Ver en texto: {titulo}',
    ocultarTextoDe: 'Ocultar el texto: {titulo}',
    rango: 'Del {desde} al {hasta}',
    senales: {
      titulo: 'Señales por día',
      ayuda: 'Toque una semana para ver cada día.',
      semanaEtiqueta: 'Semana del {desde} al {hasta}. Toque para ver cada día.',
    },
    continuidad: {
      titulo: 'Días con plática por semana',
      valor: '{dias} de {de} días',
      etiqueta: 'Del {desde} al {hasta}: platicó {dias} de {de} días',
      detalle: 'Del {desde} al {hasta} platicó {dias} de {de} días.',
    },
    habitual: {
      leyendaEsta: 'Esta semana',
      leyendaHabitual: 'Su semana habitual',
      valor: '{n} días',
      valorUno: '1 día',
      serieValor: '{serie}: {valor}',
    },
    ayudo: {
      titulo: 'La plática le ayudó',
      sinDatos: 'Esta semana ninguna plática empezó con señales de tristeza, soledad, inquietud o enojo.',
      casillaAyudo: 'Terminó con señales de tranquilidad, alegría o nostalgia',
      casillaNo: 'Terminó con otras señales',
    },
    eventos: 'Ver los eventos de {nombre}',
    eventosAyuda: 'Lo que ha pasado, día por día',
    medicamentos: {
      titulo: 'Medicamentos',
      enEspera: 'Espera que {nombre} lo confirme: {medicamento} a las {hora}',
      proponer: 'Proponer un medicamento',
      proponerAyuda: '{nombre} decide si lo agrega a sus recordatorios',
    },
  },

  /** «Eventos de {nombre}» (P19, docs/04 §3 punto 8a). Nunca lo que se platicó. Aprobados en /revisar-lenguaje (28/11). */
  eventos: {
    titulo: 'Eventos de {nombre}',
    tituloCorto: 'Eventos',
    intro: 'Lo que ha pasado, día por día. Nunca se guarda lo que platicó.',
    filtros: { todo: 'Todo', platica: 'Pláticas', alerta: 'Alertas', permiso: 'Permisos', medicamento: 'Medicamentos' } as Record<string, string>,
    filtroEtiqueta: 'Mostrar: {filtro}',
    vacio: 'No hay eventos en este periodo.',
    conHora: '{hora} · {texto}',
    platica: 'Platicó · señales de {senal}, confianza {confianza}',
    platicaInconclusa: 'Platicó · señal inconclusa',
    platicaCorregida: 'Platicó · {nombre} dijo que no era así',
    sinPlatica: 'Sin plática',
    alerta: '{motivo} · {estado}',
    alertaQuien: '{motivo} · {estado} · {quien}',
    accion: '{quien} {accion} · {motivo}',
    acciones: {
      llame: 'llamó',
      visite: 'visitó',
      descarte: 'descartó el aviso',
      no_puedo_atender: 'no pudo atender el aviso',
      intento_contacto: 'intentó comunicarse',
      solicito_apoyo: 'pidió apoyo humano',
      agregue_contacto: 'agregó un contacto',
      llamo_911: 'registró una llamada al 911',
    } as Record<string, string>,
    permisoOtorgado: 'Activó «{permiso}»',
    permisoRetirado: 'Desactivó «{permiso}»',
    contactoAutorizado: '{nombre} quedó en su lista de contactos',
    contactoRevocado: '{nombre} salió de su lista de contactos',
    conParentesco: '{nombre} ({parentesco})',
    medicamento: 'Confirmó la toma de {medicamento}',
    coordinacion: 'Coordinación',
    sistema: 'El sistema',
    alguien: 'Alguien',
  },

  /** El familiar principal propone un medicamento (P19); la persona decide. Aprobados en /revisar-lenguaje (28/11). */
  proponerMedicamento: {
    titulo: 'Proponer un medicamento',
    intro: '{nombre} decide si lo agrega a sus recordatorios. Solo el nombre y la hora, nunca la dosis.',
    enviar: 'Enviar la propuesta',
    listo: 'Listo: {medicamento} a las {hora} quedó como propuesta. {nombre} decide si lo agrega.',
  },

  /** «Mis medicamentos» (P19, docs/04 §3 punto 6). Sin dosis: solo nombre y hora. Aprobados en /revisar-lenguaje (28/11). */
  medicamentos: {
    titulo: 'Mis medicamentos',
    intro: 'Le recuerdo cada medicamento a su hora. Solo guardo el nombre y la hora, nunca la dosis.',
    vacio: 'Todavía no tiene medicamentos en sus recordatorios.',
    linea: '{hora} · {nombre}',
    cambiarHora: 'Cambiar la hora',
    cambiarHoraEtiqueta: 'Cambiar la hora de {nombre}',
    quitar: 'Quitar',
    quitarEtiqueta: 'Quitar {nombre}',
    confirmarQuitar: {
      titulo: '¿Quitar {nombre}?',
      mensaje: 'Ya no le recordaré este medicamento. Lo que ya confirmó se queda guardado.',
      confirmar: 'Sí, quitarlo',
      cancelar: 'No, dejarlo',
    },
    propuesta: '{familiar} propone: {nombre} a las {hora}.',
    propuestaPregunta: '¿Lo agrego a sus recordatorios?',
    aceptar: 'Sí, agregarlo',
    aceptarEtiqueta: 'Sí, agregar {nombre} a mis recordatorios',
    rechazar: 'No',
    rechazarEtiqueta: 'No agregar {nombre}',
    agregar: 'Agregar un medicamento',
    nombre: 'Nombre del medicamento',
    nombreAyuda: 'Solo el nombre, sin la dosis. Por ejemplo: Calcio.',
    hora: 'Hora: {hora}',
    /** P20 (#41): la hora también se escribe. Aprobados en /revisar-lenguaje (28/11). */
    horaCampo: 'Hora',
    horaCampoAyuda: 'Escríbala con números: 0730 son las 7:30 de la mañana y 1930, las 7:30 de la noche. Los dos puntos se ponen solos.',
    horaEjemplo: '07:30',
    horaBotones: 'O muévala con los botones:',
    menosHora: '− 1 hora',
    masHora: '+ 1 hora',
    menosMinutos: '− 15 min',
    masMinutos: '+ 15 min',
    menosHoraEtiqueta: 'Una hora más temprano',
    masHoraEtiqueta: 'Una hora más tarde',
    menosMinutosEtiqueta: 'Quince minutos más temprano',
    masMinutosEtiqueta: 'Quince minutos más tarde',
    guardar: 'Guardar',
    cancelar: 'Cancelar',
    agregado: 'Listo: le recordaré {nombre} a las {hora}.',
    errores: {
      vacio: 'Escriba el nombre del medicamento.',
      largo: 'El nombre es demasiado largo.',
      dosis: 'Escriba solo el nombre, sin la dosis.',
      horaIncompleta: 'Escriba los cuatro números de la hora, por ejemplo 0730.',
      horaNoExiste: 'Esa hora no existe. Escriba una entre 00:00 y 23:59.',
    } as Record<string, string>,
    sinPermiso: 'Para que le avise a la hora, active «Recordatorios» en sus permisos.',
    irAPermisos: 'Ir a mis permisos',
    avisos: {
      explicacion: 'Para avisarle en su teléfono a la hora de cada medicamento, necesito permiso para mostrar avisos.',
      permitir: 'Permitir avisos',
      negado: 'Los avisos están apagados en su teléfono. Puede activarlos en los ajustes del teléfono.',
    },
    /** El aviso del teléfono. Con el nombre del medicamento, también en la pantalla bloqueada (equipo, 27/11). */
    notificacion: { titulo: 'Hora de su medicamento', cuerpo: '{medicamento} · {hora}', canal: 'Recordatorios de medicamentos' },
  },

  /** Configuración inicial con Cochi (D13): un permiso por paso, leído en voz alta; la persona toca Sí o No. */
  configuracion: {
    titulo: 'Configuración con {asistente}',
    paso: 'Paso {actual} de {total}',
    bienvenida:
      'Hola, soy {asistente}. Antes de platicar quiero preguntarle unas cosas, una por una. Puede cambiar cualquier respuesta después en Ajustes.',
    empezar: 'Empezar',
    siguiente: 'Siguiente',
    guardar: 'Guardar',
    omitir: 'Prefiero no decir',
    nombrePregunta: '¿Cómo le gusta que le llame?',
    nombreEtiqueta: 'Cómo le llamo',
    tratoPregunta: '¿Cómo prefiere que le hable?',
    tratoUsted: 'De usted',
    tratoTu: 'De tú',
    temasPregunta: '¿De qué le gusta platicar? Por ejemplo, de su familia, de música o de su colonia.',
    temasEtiqueta: 'Temas que le alegran',
    familiarPregunta: 'Todavía no tiene a nadie de su familia en la app. ¿Quiere agregar a alguien?',
    familiarNombre: 'Nombre',
    familiarParentesco: 'Parentesco, por ejemplo: hija',
    familiarTelefono: 'Teléfono (10 dígitos, sin espacios)', // P20 (#42). Aprobado en /revisar-lenguaje (28/11)
    familiarTelefonoEjemplo: '5500000441',
    familiarCorreo: 'Correo',
    familiarCorreoEjemplo: 'nombre@correo.com', // P23: correos reales (regla 10). Aprobado en /revisar-lenguaje (29/11)
    familiarAyuda: // P20 (#42), P23 (correos reales, regla 10). Aprobado en /revisar-lenguaje (29/11)
      'Escriba el celular de 10 dígitos y el correo de la persona que agrega.',
    /** #38 (P17): qué le falta a cada dato del familiar. Aprobados el 26/11. */
    familiarErrores: {
      nombre_pila: 'Escriba el nombre.',
      parentesco: 'Escriba el parentesco, por ejemplo: hija.',
      // P20 (#42): solo dígitos; la app agrega el +52. Aprobados en /revisar-lenguaje (28/11).
      telefono: 'Revise el número: un celular de 10 dígitos no empieza con 0.', // P22 (#57). Aprobado en /revisar-lenguaje (28/11)
      telefonoVacio: 'Escriba el teléfono: 10 dígitos, sin espacios.',
      telefonoFalta: 'Falta 1 dígito: el teléfono lleva 10.',
      telefonoFaltan: 'Faltan {n} dígitos: el teléfono lleva 10.',
      correo: 'Revise el correo: debe ser como nombre@correo.com.', // P23. Aprobado en /revisar-lenguaje (29/11)
    } as Record<string, string>,
    familiarGuardar: 'Agregar',
    familiarListo:
      'Listo. Le mandamos a {nombre} un enlace para activar su cuenta. Cuando lo haga, le preguntaré si quiere que vea cómo ha estado.',
    /** P21 (modo real). Aprobados en /revisar-lenguaje (28/11). */
    familiarListoCodigo:
      'Listo, {nombre} quedó en su lista. Compártale el código de abajo para que entre. Cuando lo haga, le preguntaré si quiere que vea cómo ha estado.',
    otroFamiliar: 'Agregar a otro familiar',
    fin: 'Listo, {nombre}. Ya puede platicar conmigo cuando quiera. Si cambia de opinión, todo está en Ajustes.',
    irInicio: 'Ir al inicio',
  },

  cuenta: {
    usuarioActual: 'Usuario de prueba: {etiqueta}',
    cambiarUsuario: 'Cambiar de usuario',
    cambiarUsuarioAyuda: 'Regresa a la pantalla de entrada',
  },

  /** Cuentas del modo real (P21, docs/01 §9, docs/04 §3 puntos 1a–1f, 7a y 8e). Aprobados en /revisar-lenguaje (28/11). */
  cuentas: {
    abriendo: 'Abriendo su sesión…',
    bienvenida: {
      titulo: '¿Quién va a registrarse?',
      intro: 'Es la primera vez que se usa {app} en este teléfono.',
      persona: 'Soy la persona mayor',
      personaAyuda: 'Usted crea su cuenta y agrega a su familia',
      cuidador: 'Soy familiar o cuidador',
      cuidadorAyuda: 'Usted registra a la persona mayor y a su familia',
      yaTengo: 'Ya tengo cuenta',
      codigo: 'Tengo un código de invitación',
    },
    campos: {
      nombre: 'Su nombre',
      nombrePersona: 'Nombre de la persona mayor',
      telefono: 'Su teléfono (10 dígitos, sin espacios)',
      telefonoPersona: 'Teléfono de la persona mayor (10 dígitos)',
      correo: 'Su correo',
      contrasena: 'Contraseña (al menos 8 caracteres)',
      contrasenaRepetir: 'Escriba la contraseña otra vez',
      parentesco: '¿Qué es usted de la persona mayor? Por ejemplo: hija',
      codigo: 'Código de invitación',
      codigoAyuda: 'Son 8 letras y números, por ejemplo K7M4-Q2XP.',
      verClave: 'Ver lo que escribí',
      ocultarClave: 'Ocultar lo que escribí',
      verClaveDe: 'Ver lo que escribí: {campo}',
      ocultarClaveDe: 'Ocultar lo que escribí: {campo}',
    },
    pin: {
      crear: 'Cree su PIN de 8 dígitos',
      crearPara: 'Cree el PIN de {nombre} (8 dígitos)',
      repetir: 'Escriba el PIN otra vez',
      ayuda: 'Solo números. Evite los fáciles de adivinar, como 12345678.',
      ayudaPara: '{nombre} entrará en su propio teléfono con su número y este PIN. Dígaselo en persona.',
      noCoinciden: 'Los dos PIN no son iguales.',
      clavesNoCoinciden: 'Las dos contraseñas no son iguales.',
      corto: 'El PIN lleva 8 números.',
    },
    registroPersona: {
      titulo: 'Crear mi cuenta',
      intro: 'Con su teléfono y su PIN entrará a {app}, en este teléfono o en otro.',
      continuar: 'Continuar',
      crear: 'Acepto el aviso y crear mi cuenta',
    },
    registroCuidador: {
      titulo: 'Registrar a la persona mayor',
      pasoUsted: 'Paso 1 de 3: sus datos',
      pasoPersona: 'Paso 2 de 3: la persona mayor',
      pasoAviso: 'Paso 3 de 3: aviso de privacidad',
      intro: 'Usted registra a la persona mayor, pero ella decide qué compartir y con quién cuando entre en su teléfono.',
      continuar: 'Continuar',
      crear: 'Acepto el aviso y registrar',
    },
    entrar: {
      titulo: 'Entrar',
      quien: '¿Quién va a entrar?',
      persona: 'Soy la persona mayor',
      otro: 'Soy familiar o de Coordinación',
      telefono: 'Su teléfono (10 dígitos)',
      pin: 'Su PIN de 8 dígitos',
      correo: 'Su correo',
      contrasena: 'Su contraseña',
      entrar: 'Entrar',
      // P23 (docs/04 1g). Aprobados en /revisar-lenguaje (29/11)
      olvidePinBoton: 'Olvidé mi PIN',
      olvidePin: 'También puede pedirle a su familiar principal que le ponga uno nuevo desde su propia app.',
    },
    /** P23 (docs/04 1g, docs/03 caso 27): «Olvidé mi PIN». Aprobados en /revisar-lenguaje (29/11). */
    recuperar: {
      titulo: 'Poner un PIN nuevo',
      intro: 'Escriba su teléfono. Le mandaremos un código al correo del familiar que le ayuda con la app.',
      mandar: 'Mandar código',
      enviado: 'Si ese teléfono tiene cuenta, en unos minutos llegará un código al correo de su familiar. Pídaselo: vence en 30 minutos.',
      codigo: 'Código del correo (8 números)',
      pinNuevo: 'Su PIN nuevo de 8 dígitos',
      repetir: 'Escriba el PIN nuevo otra vez',
      poner: 'Poner mi PIN nuevo y entrar',
      otroCodigo: 'Mandar otro código',
    },
    invitacion: {
      titulo: 'Entrar con un código de invitación',
      intro: 'Escriba el código que le compartieron y cree su contraseña. Después entrará con el correo con el que le agregaron y esta contraseña.',
      entrar: 'Acepto el aviso y entrar',
    },
    aviso: {
      titulo: 'Aviso de privacidad',
      borrador: 'Borrador sin revisión legal: por ahora solo se usa con datos de prueba.',
      leer: 'Léalo antes de continuar. También puede escucharlo.',
      acepto: 'Acepto',
      noAcepto: 'No acepto',
      noAceptoDetalle: 'Sin aceptar el aviso no se puede usar la app. Puede cerrar sesión y volver cuando quiera.',
      temaEscuchar: 'el aviso de privacidad',
      /** docs/aviso_privacidad_borrador.md, versión 2026-11-28-borrador. Lo marcado [pendiente] lo completa el equipo. */
      secciones: [
        {
          titulo: 'Quién cuida sus datos',
          parrafos: [
            '[pendiente: nombre del responsable], con domicilio en [pendiente], es responsable de sus datos personales. Para cualquier duda puede escribir a [pendiente: correo de contacto].',
          ],
        },
        {
          titulo: 'Qué datos usamos',
          parrafos: [
            'Para que pueda entrar: su nombre, su teléfono y su PIN. Del PIN solo guardamos una versión cifrada: nadie puede leerlo.',
            'De sus familiares: nombre, parentesco, teléfono, correo y los apodos con que usted les llama.',
            'De sus pláticas con {asistente}: solo la fecha, la duración y una señal de cómo se sintió, con qué tan segura es. Es un resultado experimental: no es un diagnóstico.',
            'Lo que usted cuenta de cómo le gusta platicar, sus medicamentos (solo nombre y hora) y los permisos que nos da.',
            'Nunca guardamos lo que usted dice o escribe en sus pláticas ni su voz.',
            'Las señales de cómo se siente son datos sensibles: le pedimos su permiso uno por uno y puede retirarlo cuando quiera.',
          ],
        },
        {
          titulo: 'Para qué los usamos',
          parrafos: [
            `Para platicar con usted y recordarle sus medicamentos; para avisar a los familiares que usted autorice cuando algo le preocupe; y, si usted lo permite, para avisar a ${COORDINACION_NAME} cuando nadie de su familia responde. No los usamos para publicidad ni los vendemos.`,
          ],
        },
        {
          titulo: 'Con quién los compartimos',
          parrafos: [
            `Con los familiares que usted autorice, solo lo que cada uno puede ver y nunca lo que usted platica. Con ${COORDINACION_NAME}, solo con su permiso. Con un servicio de inteligencia artificial, solo si está activado: recibe sus palabras sin su nombre ni el de su familia, y sin teléfonos ni correos. Su voz se convierte en texto en un servicio nuestro.`,
          ],
        },
        {
          titulo: 'Sus derechos',
          parrafos: [
            'Puede conocer sus datos, corregirlos, pedir que los borremos y oponerse a su uso. Puede retirar su permiso en Ajustes («Dejar de compartir», sus permisos y «Borrar mi historial») o escribiendo a [pendiente: correo de contacto].',
          ],
        },
        {
          titulo: 'Cuánto tiempo y cómo los cuidamos',
          parrafos: [
            'Las señales y los avisos, 12 meses desde que se cierran; sus medicamentos, hasta que usted los quite. Las contraseñas y los PIN se guardan cifrados y cada persona solo ve lo que le toca.',
            'Si este aviso cambia, se lo mostraremos de nuevo y le pediremos que lo acepte.',
          ],
        },
      ],
    },
    errores: {
      pin_formato: 'El PIN lleva 8 números.',
      pin_facil: 'Ese PIN es fácil de adivinar. Elija otro.',
      telefono: 'Escriba los 10 dígitos del celular, sin espacios.', // P22 (#57). Aprobado en /revisar-lenguaje (28/11)
      correo: 'Revise el correo: debe ser como nombre@correo.com.', // P23. Aprobado en /revisar-lenguaje (29/11)
      contrasena_corta: 'La contraseña lleva al menos 8 caracteres.',
      nombre: 'Escriba solo el nombre, con letras.',
      parentesco: 'Escriba el parentesco, por ejemplo: hija.',
      telefono_en_uso: 'Ese teléfono ya tiene cuenta. Toque «Ya tengo cuenta».',
      correo_en_uso: 'Ese correo ya tiene cuenta. Toque «Ya tengo cuenta».',
      credencial: 'Los datos no coinciden. Revíselos e intente de nuevo.',
      espera: 'Por seguridad, espere {minutos} minutos e intente de nuevo.',
      esperaUno: 'Por seguridad, espere 1 minuto e intente de nuevo.',
      codigo: 'Ese código no sirve: ya se usó, venció o no existe. Pida uno nuevo.',
      aviso_version: 'El aviso de privacidad cambió. Cierre la app y ábrala de nuevo.',
    } as Record<string, string>,
    codigoInvitacion: {
      titulo: 'Para que {nombre} entre, compártale este código:',
      vence: 'Vence en {horas} horas y sirve una sola vez.',
      compartir: 'Compartir el código',
      porCorreo: 'También se lo mandamos a {nombre} por correo.', // P23. Aprobado en /revisar-lenguaje (29/11)
      mensaje: 'Le invito a {app}. Descargue la app, toque «Tengo un código de invitación» y escriba este código: {codigo}',
    },
    esperando: {
      titulo: 'Esperando que {nombre} confirme',
      detalle: 'Cuando entre en su teléfono, {asistente} le preguntará qué quiere compartir y con quién.',
      familiares: 'Familiares que agregó',
      ninguno: 'Todavía no ha agregado a nadie más.',
      agregar: 'Agregar a otro familiar',
    },
    cerrar: {
      entro: 'Entró como {etiqueta}',
      boton: 'Cerrar sesión',
      titulo: '¿Cerrar sesión?',
      mensajePin: 'Para volver a entrar le pediremos su teléfono y su PIN.',
      mensajeClave: 'Para volver a entrar le pediremos su correo y su contraseña.',
      confirmar: 'Sí, cerrar sesión',
      cancelar: 'No, seguir aquí',
    },
    cambiarPin: {
      titulo: 'Cambiar el PIN de {nombre}',
      intro: 'Si {nombre} olvidó su PIN, póngale uno nuevo. {nombre} sabrá que usted lo cambió: {asistente} se lo dirá en su siguiente plática.',
      nuevo: 'PIN nuevo de {nombre}',
      guardar: 'Guardar el PIN nuevo',
      listo: 'Listo. Dígale a {nombre} su PIN nuevo en persona.',
    },
  },

  /** Errores de la API por tipo; la app no muestra el `detail` que manda el servidor. */
  /** Administración (P18, docs/04 §3): para el equipo técnico. Solo cifras. Aprobados el 27/11. */
  administracion: {
    entrar: {
      titulo: 'Entrar a Administración',
      intro: 'Solo para el equipo técnico. Aquí se ven cifras del sistema, nunca lo que platica nadie.',
      etiqueta: 'Contraseña',
      boton: 'Entrar',
      entrando: 'Revisando…',
      incorrecta: 'La contraseña no es correcta. Le quedan {n} intentos antes de tener que esperar.',
      incorrectaUno: 'La contraseña no es correcta. Le queda 1 intento antes de tener que esperar.',
      espera: 'Hubo varios intentos con una contraseña equivocada. Podrá intentar de nuevo en {tiempo}.',
      sinClave: 'Todavía no hay contraseña configurada en el servidor (api/.env).',
      vacia: 'Escriba la contraseña.',
      volver: 'Volver',
    },
    titulo: 'Administración',
    nota: 'Solo números: aquí nunca se ve lo que platica nadie ni los datos de una persona.',
    actualizar: 'Actualizar',
    salir: 'Salir de Administración',
    sesionTerminada: 'La sesión de Administración terminó. Entre de nuevo.',
    servicios: {
      titulo: 'Servicios',
      api: 'API',
      apiOk: 'Funciona · modo {modo}',
      vozATexto: 'Voz a texto',
      vozDeCochi: 'Voz de {asistente}',
      listo: 'Lista',
      noDisponible: 'No disponible',
      enGpu: 'Lista, en la tarjeta gráfica (GPU)',
      enProcesador: 'Lista, en el procesador',
      voces: 'Lista · voces: {voces}',
      claude: 'Claude (Anthropic)',
      conClave: 'Clave configurada',
      sinClave: 'Sin clave: {asistente} contesta con el guion',
      modelos: 'Modelos: {cochi} para conversar y {clasificador} para la señal',
      ultimaRespuesta: 'Última respuesta: {fecha}',
      sinRespuesta: 'No ha respondido desde que arrancó la API',
      ultimoError: 'Último error: {motivo} ({fecha})',
      topeAlcanzado: 'Se llegó al tope de gasto: {asistente} contesta con el guion',
      probar: 'Probar Claude',
      probando: 'Probando…',
      probarAyuda: 'Hace una llamada mínima; cuesta fracciones de centavo y cuenta para el tope.',
      pruebaOk: 'Claude respondió en {segundos} s ({modelo}).',
      pruebaFallo: 'Claude no respondió: {motivo}.',
    },
    /** Por qué Claude no respondió (motivo de la API). */
    motivos: {
      tiempo: 'tardó demasiado',
      red: 'sin conexión',
      error: 'error del servicio',
      salida_invalida: 'respuesta con un formato que no sirve',
      tope: 'se llegó al tope de gasto',
      sin_clave: 'falta la clave',
    } as Record<string, string>,
    interruptores: {
      titulo: 'Inteligencia artificial',
      intro: 'Valen para todas las personas desde su siguiente plática; la que está en curso sigue como empezó.',
      cochi_ia: '{asistente} conversa con IA',
      clasificador_ia: 'La señal la da la IA',
      prendido: 'Encendido', // las mismas palabras que el interruptor (permisos.activo / apagado)
      apagado: 'Apagado',
      prender: {
        titulo: '¿Encender «{nombre}»?',
        mensaje:
          'Valdrá para todas las personas desde su siguiente plática. Lo que digan se enviará como texto a Anthropic (Claude), con sus nombres y los de su familia cambiados, y verán un aviso en la plática.',
        confirmar: 'Sí, encender',
        cancelar: 'Cancelar',
      },
      apagar: {
        titulo: '¿Apagar «{nombre}»?',
        mensaje: 'Desde la siguiente plática de cada persona se usará lo de siempre, sin IA.',
        confirmar: 'Sí, apagar',
        cancelar: 'Cancelar',
      },
      historial: 'Cambios recientes',
      sinCambios: 'Sin cambios: vale lo que dice api/.env.',
      cambio: '{fecha} · {nombre}: {estado}',
    },
    usuarios: {
      titulo: 'Usuarios',
      personas_mayores: 'Personas mayores',
      familiares_principales: 'Familiares principales',
      demas_contactos: 'Demás contactos',
      contactos_sin_autorizar: 'Contactos sin autorizar todavía',
      coordinacion: 'Coordinación',
      fila: '{nombre}: {n}',
    },
    uso: {
      titulo: 'Uso de la IA, últimos 7 días',
      gasto: 'Gastado en total: US${gasto} de un tope de US${tope}',
      dia: '{dia}: {ia} turnos con IA y {guion} con guion · US${usd}',
      tiempo: ' · {segundos} s en promedio',
      modelos: 'Por modelo',
      modelo: '{modelo}: {llamadas} llamadas · US${usd} · {promedio} s en promedio, {maximo} s el más lento',
      sinLlamadas: 'Sin llamadas a Claude en estos días.',
      respaldos: 'Cuándo contestó el guion en lugar de Claude',
      sinRespaldos: 'Ninguna vez.',
      respaldo: '{motivo}: {n}',
    },
    /** Motivos de respaldo (las claves que cuenta la API). */
    respaldos: {
      tope: 'se llegó al tope de gasto',
      sin_clave: 'faltaba la clave',
      sin_prompts: 'faltaban las instrucciones de {asistente}',
      cochi_tiempo: 'Claude tardó más de lo permitido',
      cochi_red: 'sin conexión con Claude',
      cochi_error: 'error de Claude',
      cochi_vacia: 'Claude no dio respuesta',
      cochi_larga: 'la respuesta era demasiado larga',
      cochi_ofrece_avisar: '{asistente} ofrecía avisar a alguien por su cuenta',
      clasificador_tiempo: 'la señal tardó más de lo permitido',
      clasificador_red: 'sin conexión para la señal',
      clasificador_error: 'error al dar la señal',
      clasificador_salida_invalida: 'la señal llegó con un formato que no sirve',
    } as Record<string, string>,
    seguridad: {
      titulo: 'Señales de seguridad, últimos 7 días',
      nota: 'Solo conteos: no se guarda qué se dijo.',
      posible_crisis: 'La IA marcó «posible crisis»',
      marca_crisis: '{asistente} con IA marcó una posible crisis',
      crisis_por_ia: 'Veces que la IA subió la plática a nivel 3 (decisión C)',
      filtro: 'Respuestas que detuvo el filtro de salida',
    },
    parametros: {
      titulo: 'Parámetros (solo para ver)',
      nota: 'Se cambian en data/seed/config_reglas.json, en api/.env o en la app.',
      r2: 'Patrón repetido (R2): {minimo} de los últimos {ventana} días con plática',
      r3: 'Días sin platicar para avisar (R3): {dias}',
      pausa: 'Pausa más larga: {dias} días',
      plazos: 'Plazo de la primera persona por nivel: {plazos}',
      r5: 'Plazo para agregar a alguien (R5): {horas} h',
      coordinacion911: 'En nivel 4, Coordinación llama al 911 si nadie confirma en {minutos} min',
      lineaVida: 'Menciones de la Línea de la Vida por plática: {n} como máximo',
      inactiva: 'Una plática sin turnos se descarta a los {minutos} min',
      vigencia: 'Los permisos vencen a los {dias} días',
      lineaBase: 'Comparación con su semana habitual desde los {dias} días con plática',
      version: 'Versión del clasificador: {version}',
      modelos: 'Modelos: {cochi} y {clasificador}',
      esperas: 'Espera máxima de Claude: {cochi} s para conversar y {clasificador} s para la señal',
      historial: 'Turnos de la plática en curso que recibe {asistente}: {n}',
      tope: 'Tope de gasto: US${tope}',
      grabacion: 'La grabación termina tras {silencio} s de silencio o a los {maximo} s',
      plazoNivel: 'nivel {nivel}: {plazo}',
    },
    unidades: { horas: '{n} h', minutos: '{n} min' },
  },

  errores: {
    red: 'No pudimos conectarnos. Revise su internet e intente de nuevo.',
    sinUsuario: 'Elija un usuario de prueba para entrar.',
    sinPermiso: 'No tiene permiso para ver o cambiar esto.',
    noExiste: 'No encontramos esa información.',
    conflicto: 'Ese cambio no se puede hacer en este momento.',
    datos: 'Falta un dato o hay un dato que no es válido.',
    desconocido: 'Algo salió mal. Intente de nuevo.',
    espera: 'Espere un momento antes de intentar de nuevo.',
    /** #38 (P17): un 422 dice qué datos revisar. */
    datosCampos: 'Revise estos datos: {campos}.',
  },
  /** Nombre de cada dato, para decir cuál revisar (errores.datosCampos). */
  campos: {
    nombre_pila: 'nombre',
    parentesco: 'parentesco',
    telefono: 'teléfono',
    correo: 'correo',
    apodos: 'apodos',
    texto: 'texto',
    valor: 'respuesta',
  } as Record<string, string>,

  /** Estado de la alerta: el nombre válido (CLAUDE.md §4) y una línea en lenguaje simple. */
  estadosAlerta: {
    Nueva: 'Se acaba de crear; el aviso está por enviarse.',
    Notificada: 'Ya se avisó a la persona responsable.',
    'En revisión': 'La persona responsable ya la abrió.',
    Atendida: 'Alguien registró que llamó o visitó.',
    Descartada: 'Alguien la cerró y escribió el motivo.',
    'Sin respuesta': 'Nadie respondió a tiempo; pasó a la siguiente persona.',
    'Pendiente de seguimiento humano': 'Nadie de la familia respondió a tiempo; necesita seguimiento de una persona.',
    'Cerrada por revocación': 'Se cerró porque dejó de compartir.',
  } satisfies Record<EstadoAlerta, string>,
  etiquetaEstado: 'Estado: {estado}. {explicacion}',
  /** En R4 inminente la alerta llega a Coordinación desde el primer minuto, junto con la familia (docs/01 §3). Sin
   * prometer atención fuera de horario (docs/06 §A). 🔎 Validar con especialistas (revisión de lenguaje de P09). */
  pendienteInminente: `Por la urgencia, también se avisó a ${COORDINACION_NAME} desde el primer momento, en su horario de atención.`,

  /** Nivel de la alerta para el familiar (docs/04 §4; propuesta en la bitácora). Los nombres internos no se muestran. */
  niveles: {
    1: 'Conviene platicar pronto',
    2: 'Conviene actuar hoy',
    3: 'Atender cuanto antes',
    4: 'Atender de inmediato',
  },
  solicitudContacto: 'Pidió agregar un contacto',

  /** Textos fijos de docs/04 §4. */
  fijos: {
    cierreSesion: 'Guardé solo cómo se sintió hoy, no lo que me contó.',
    sinConsentimiento:
      'Hoy solo vamos a platicar; no guardaré nada. Le notificaré a su familiar para que le ayude a activar de nuevo sus permisos.',
    botonCrisis: 'Hablar con alguien ahora',
    bannerR1: 'Le avisamos a {familiar} que le gustaría platicar.',
    bannerR2: 'Le avisamos a {familiar} para que se comunique con usted.',
    revocacion: '{nombre} dejó de compartir el {fecha}.',
    permisoVencido:
      'El permiso de {nombre} para compartir con usted venció el {fecha}. Solo {nombre} puede renovarlo: en su app, Ajustes → Permisos → «Compartir con mi familia».',
    inconcluso: 'Señal inconclusa',
  },

  /** P23 (docs/04 1h): avisos push para familiares y Coordinación, en modo real. Aprobados en /revisar-lenguaje (29/11). */
  avisosPush: {
    titulo: 'Avisos en este teléfono',
    detalle: 'Para avisarle aunque no tenga la app abierta, necesito permiso para mostrar avisos.',
    permitir: 'Permitir avisos',
    ahoraNo: 'Ahora no',
    negado: 'Los avisos están apagados en los ajustes del teléfono. Verá cada aviso al abrir la app.',
    canal: 'Avisos de {app}',
  },

  estadoApi: {
    titulo: 'Estado del servidor',
    consultando: 'Consultando…',
    ok: 'Conectado: {status}',
    error: 'Sin conexión con el servidor',
    detalleError: 'Revise que la API esté encendida en {url}.',
    modo: 'Modo: {modo}',
    servidor: 'Servidor: {url}',
    reintentar: 'Volver a consultar',
    reintentarAyuda: 'Consulta otra vez el estado del servidor',
  },
} as const;

/** Sustituye {clave} por su valor: formatear('Modo: {modo}', { modo: 'demo' }). */
export function formatear(texto: string, valores: Record<string, string | number>): string {
  return texto.replace(/\{(\w+)\}/g, (coincidencia, clave: string) =>
    clave in valores ? String(valores[clave]) : coincidencia,
  );
}

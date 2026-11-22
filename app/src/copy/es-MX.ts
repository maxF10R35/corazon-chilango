/**
 * Todo texto visible de la app vive aquí (CLAUDE.md §3, regla 7).
 * Revisión: python ../tools/check_lenguaje.py src  ·  pruebas: __tests__/copy.test.ts
 * Trato de "usted" a la persona mayor (y en las pantallas de entrada, que ella también usa).
 * Los textos fijos de docs/04 §4 se copian tal cual; la prueba los compara con el documento.
 */

export const APP_NAME = 'Corazón Chilango';
export const ASSISTANT_NAME = 'Cochi';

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
  },

  /** docs/04 §1 y §4. El SOS abre el marcador; la app no llama ni monitorea. */
  sos: {
    boton: 'SOS',
    etiqueta: 'SOS: abrir el marcador del teléfono con el 911',
    titulo: 'SOS · 911',
    aviso: 'Llame al 911 desde su teléfono. {app} no monitorea esta llamada.',
    numero: 'Número de emergencias: 911',
    sinMarcador: 'Si su teléfono no abrió el marcador, marque el 911 usted mismo.',
  },

  escuchar: {
    boton: 'Escuchar',
    detener: 'Detener',
    etiqueta: 'Escuchar en voz alta: {tema}',
    etiquetaDetener: 'Detener la lectura en voz alta',
  },

  encabezado: {
    altoContraste: 'Alto contraste',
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
        marca: 'Modo fácil',
        descripcion: 'Letra y botones grandes, y lectura en voz alta.',
      },
      familiar: {
        titulo: 'Soy familiar o cuidador',
        marca: 'Seguimiento',
        descripcion: 'Alertas y resumen semanal de la persona que acompaña.',
      },
      coordinacion: {
        titulo: 'Coordinación del piloto',
        marca: 'Coyoacán',
        descripcion: 'Seguimiento humano cuando nadie de la familia responde a una alerta.',
      },
      demo: {
        titulo: 'Panel de demo',
        marca: 'Simulado',
        descripcion: 'Reloj simulado, bitácora y reinicio de los datos de prueba.',
      },
    },
    notaPerfil: 'Podrá cambiar de perfil o activar el alto contraste en cualquier momento.',
    panelDemo: 'Panel de demo',
    panelDemoAyuda: 'Herramientas de la demostración: reloj simulado y bitácora',
    pasoEntrar: 'Paso 2 de 2: Entrar',
    tituloEntrar: 'Iniciar sesión en {app}',
    telefono: 'Número de teléfono',
    telefonoEjemplo: '+52 55 0000 0000',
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
    ajustes: 'Ajustes',
    seguimiento: 'Seguimiento',
    pendientes: 'Pendientes',
    cuenta: 'Cuenta',
    panel: 'Panel de demo',
    perfil: 'Su perfil',
    entrar: 'Entrar',
  },

  /** Pantallas que se completan en fases siguientes. */
  provisional: {
    llegaEn: 'Esta pantalla se completa en la fase {fase}.',
    personaMayor: {
      titulo: 'Platicar con {asistente}',
      descripcion: 'Aquí estarán el botón «Toque y hable», sus permisos activos y su próximo recordatorio.',
    },
    familiar: {
      titulo: 'Seguimiento',
      descripcion: 'Aquí estarán las alertas que le lleguen, el resumen semanal y sus contactos.',
    },
    coordinacion: {
      titulo: 'Pendientes de seguimiento humano',
      descripcion: 'Aquí estarán las alertas que nadie de la familia atendió a tiempo.',
    },
    demo: {
      titulo: 'Panel de demo',
      descripcion:
        'Aquí estarán el reloj simulado, la bitácora de eventos, el reinicio de datos y los enlaces de activación.',
    },
  },

  inicio: {
    saludo: '¡Hola, {nombre}!',
  },

  cuenta: {
    usuarioActual: 'Usuario de prueba: {etiqueta}',
    cambiarUsuario: 'Cambiar de usuario',
    cambiarUsuarioAyuda: 'Regresa a la pantalla de entrada',
  },

  /** Errores de la API por tipo; la app no muestra el `detail` que manda el servidor. */
  errores: {
    red: 'No pudimos conectar con el servidor. Revise su conexión e intente de nuevo.',
    sinUsuario: 'Elija un usuario de prueba para entrar.',
    sinPermiso: 'No tiene permiso para ver o cambiar esto.',
    noExiste: 'No encontramos esa información.',
    conflicto: 'Ese cambio no se puede hacer en este momento.',
    datos: 'Falta un dato o hay un dato que no es válido.',
    desconocido: 'Algo salió mal. Intente de nuevo.',
  },

  /** Estado de la alerta: el nombre válido (CLAUDE.md §4) y una línea en lenguaje simple. */
  estadosAlerta: {
    Nueva: 'Se acaba de crear; el aviso está por enviarse.',
    Notificada: 'Ya se avisó a la persona responsable.',
    'En revisión': 'La persona responsable ya la abrió.',
    Atendida: 'Alguien registró que llamó o visitó.',
    Descartada: 'Alguien la cerró y escribió el motivo.',
    'Sin respuesta': 'Nadie respondió a tiempo; pasó a la siguiente persona.',
    'Pendiente de seguimiento humano': 'La tiene Coordinación del piloto.',
    'Cerrada por revocación': 'Se cerró porque dejó de compartir.',
  } satisfies Record<EstadoAlerta, string>,
  etiquetaEstado: 'Estado: {estado}. {explicacion}',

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

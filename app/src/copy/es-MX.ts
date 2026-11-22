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
    subtitulo: 'Pantalla temporal de la fase 1',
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

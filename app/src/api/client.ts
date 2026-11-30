/**
 * Cliente HTTP de la API. La URL sale de EXPO_PUBLIC_API_URL (app/.env).
 * Navegador y emulador de iOS: http://localhost:8000 · Emulador de Android: http://10.0.2.2:8000
 * Celular físico: la IP de la computadora en la red (ver README).
 *
 * Autenticación simulada: cada petición lleva `X-Demo-User` con el usuario elegido (fijarUsuario). Las del Panel de
 * demo van siempre como `DEMO`, sin importar quién esté en pantalla.
 * Los errores se traducen a textos de es-MX.ts; el `detail` del servidor no se muestra.
 */

import { copy } from '../copy/es-MX';
import type { Grabacion } from '../voz/grabacion';
import type {
  AdelantoDemo,
  AudioDeCochi,
  EstadoVozServidor,
  Interruptor,
  InterruptoresAdmin,
  PruebaIA,
  ResumenAdmin,
  AlertaVista,
  Bitacora,
  EnlaceActivacion,
  ContactoDificil,
  Continuidad,
  ContinuidadSemanal,
  EventosDePersona,
  DetalleAlerta,
  ContactoNuevo,
  CampoFicha,
  CampoFormulario,
  EleccionContactoDificil,
  EstadoConsentimiento,
  Evolucion,
  LineaBase,
  MedicamentosDeHoy,
  MedicamentoVista,
  Pendientes,
  PerfilCoordinacion,
  IndicadoresCoordinacion,
  InvitacionFamiliar,
  PersonaDeFamiliar,
  DecisionVinculo,
  ReinicioDemo,
  RelojDemo,
  RasgoFicha,
  RespuestaCierre,
  RespuestaInicio,
  RespuestaTurno,
  RespuestaTurnoVoz,
  ResumenPersona,
  Salud,
  SenalPlatica,
  SesionReal,
  RegistroPersona,
  RegistroCuidador,
  AltaContacto,
  SenalesPeriodo,
  Tendencia,
  TipoConsentimiento,
  UsuarioDemo,
  VinculoPersona,
  VistaAlerta,
} from './tipos';

export type * from './tipos';

/** La de la compilación (EXPO_PUBLIC_API_URL); en el teléfono se puede cambiar en «Servidor» (P17). */
export const API_URL_INICIAL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000').replace(/\/+$/, '');
let API_URL = API_URL_INICIAL;
/** ⚙ Para «Probar conexión»: si la computadora no contesta en este tiempo, se avisa. */
const TIEMPO_PRUEBA_MS = 5000;

/** Cambia el servidor al que habla la app (sin barra al final). */
export function fijarServidor(url: string): void {
  API_URL = url.replace(/\/+$/, '');
}

/**
 * Lo que la persona escribió, como dirección: agrega http:// si falta. null si no parece una dirección
 * (por ejemplo `192.168.1.50:8000` o `http://mi-compu.local:8000`).
 */
export function normalizarServidor(texto: string): string | null {
  const limpio = texto.trim().replace(/\/+$/, '');
  if (!limpio) return null;
  const con = /^https?:\/\//i.test(limpio) ? limpio : `http://${limpio}`;
  return /^https?:\/\/[\w.-]+(:\d{1,5})?(\/[\w./-]*)?$/i.test(con) ? con : null;
}

/** ¿Contesta la API en esa dirección? Sin usuario, con un tiempo corto. */
export async function probarServidor(url: string): Promise<boolean> {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), TIEMPO_PRUEBA_MS);
  try {
    const respuesta = await fetch(`${url}/health`, { headers: { Accept: 'application/json' }, signal: control.signal });
    if (!respuesta.ok) return false;
    const salud = (await respuesta.json()) as { status?: string };
    return salud.status === 'ok';
  } catch {
    return false;
  } finally {
    clearTimeout(temporizador);
  }
}
const TIEMPO_LIMITE_MS = 8000;
/** ⚙ Un turno por voz sube la grabación y espera a Whisper (la API le da hasta 30 s al servicio de voz). */
const TIEMPO_LIMITE_VOZ_MS = 40_000;
/** ⚙ Generar la voz de Cochi tarda unos segundos; si tarda más, se usa la voz del aparato. */
const TIEMPO_LIMITE_VOZ_COCHI_MS = 20_000;

let usuarioActual: string | null = null;
/** Usuario sembrado con el que firma el Panel de demo (docs/03: Demo/Admin). */
const USUARIO_PANEL = 'DEMO';

/** Usuario de prueba con el que se firman las peticiones (null al salir). */
export function fijarUsuario(id: string | null): void {
  usuarioActual = id;
}

/** P21 (modo real): el token de la sesión. Con él, las peticiones del usuario llevan `Authorization: Bearer` en lugar
 * de `X-Demo-User`. Vive en memoria; en el teléfono se guarda cifrado (state/token.ts). */
let tokenSesion: string | null = null;
/** Lo que hace la app cuando la API dice que la sesión ya no vale (p. ej. se cerró en otro lado). */
let alTerminarSesion: (() => void) | null = null;

export function fijarToken(token: string | null): void {
  tokenSesion = token;
}

export function alPerderSesion(funcion: (() => void) | null): void {
  alTerminarSesion = funcion;
}

/** Para pedir con la sesión real aunque todavía no se sepa quién es (al abrir la app: «¿quién soy?»). */
const CON_SESION = '\u0000sesion';

/** Encabezados de quién pide: sin usuario (`null`), con la sesión real o con el usuario de prueba. */
function firma(como: string | null): Record<string, string> {
  if (como === null) return {};
  if (tokenSesion && (como === CON_SESION || como === usuarioActual)) return { Authorization: `Bearer ${tokenSesion}` };
  if (como === CON_SESION) return {};
  return { 'X-Demo-User': como };
}

/** Sesión de Administración (P18): vive solo en la memoria de la app; al cerrarla o reiniciar la app hay que entrar
 * de nuevo. Nunca se guarda en el teléfono. */
let sesionAdmin: string | null = null;

export function haySesionAdmin(): boolean {
  return sesionAdmin !== null;
}

export function olvidarSesionAdmin(): void {
  sesionAdmin = null;
}

/** Si ya se eligió un usuario (la voz del servidor lo necesita; antes se usa la del aparato). */
export function hayUsuario(): boolean {
  return usuarioActual !== null;
}

export type TipoError = keyof typeof copy.errores;

export class ErrorApi extends Error {
  constructor(
    readonly tipo: TipoError,
    readonly estado?: number,
    /** Lo que el servidor pide para continuar, p. ej. "confirmo_consecuencia" al retirar el aviso en crisis. */
    readonly requiere?: string,
    /** Por qué falló, cuando el servidor lo dice (p. ej. "sin_voz" en un turno por voz). */
    readonly motivo?: string,
    /** En un 422: qué campos no pasaron (p. ej. ["telefono"]). El texto lo pone la app. */
    readonly campos: string[] = [],
    /** Cifras que manda el servidor con el error (P18: `intentos_restantes`, `espera_s` al entrar a Administración). */
    readonly numeros: Record<string, number> = {},
  ) {
    super(copy.errores[tipo]);
    this.name = 'ErrorApi';
  }
}

export function tipoDeError(estado: number): TipoError {
  if (estado === 401) return 'sinUsuario';
  if (estado === 403) return 'sinPermiso';
  if (estado === 404) return 'noExiste';
  if (estado === 409) return 'conflicto';
  if (estado === 422) return 'datos';
  if (estado === 429) return 'espera';
  return 'desconocido';
}

/** Del `detail` estructurado del servidor solo se leen `requiere` y `motivo`; su `mensaje` no se muestra. */
async function errorDe(respuesta: Response): Promise<ErrorApi> {
  let requiere: string | undefined;
  let motivo: string | undefined;
  const campos: string[] = [];
  const numeros: Record<string, number> = {};
  try {
    const cuerpo = (await respuesta.json()) as { detail?: unknown };
    const detalle = cuerpo.detail;
    if (Array.isArray(detalle)) {
      // Errores de validación de FastAPI (sin `input`: main.py lo quita): el último tramo de `loc` es el campo.
      for (const error of detalle) {
        const loc = (error as { loc?: unknown[] }).loc;
        const campo = Array.isArray(loc) ? loc[loc.length - 1] : undefined;
        if (typeof campo === 'string' && !campos.includes(campo)) campos.push(campo);
      }
    } else if (detalle && typeof detalle === 'object') {
      const { requiere: r, motivo: m } = detalle as { requiere?: unknown; motivo?: unknown };
      if (r !== undefined) requiere = String(r);
      if (m !== undefined) motivo = String(m);
      for (const [clave, valor] of Object.entries(detalle)) if (typeof valor === 'number') numeros[clave] = valor;
    }
  } catch {
    // sin cuerpo JSON: no hay nada que pedir
  }
  return new ErrorApi(tipoDeError(respuesta.status), respuesta.status, requiere, motivo, campos, numeros);
}

async function pedir<T>(
  metodo: 'GET' | 'POST' | 'PUT' | 'DELETE',
  ruta: string,
  cuerpo?: unknown,
  como: string | null = usuarioActual,
  limiteMs = TIEMPO_LIMITE_MS,
  admin = false,
): Promise<T> {
  const encabezados: Record<string, string> = { Accept: 'application/json' };
  if (admin) {
    if (sesionAdmin) encabezados['X-Admin-Token'] = sesionAdmin;
  } else Object.assign(encabezados, firma(como));
  if (cuerpo !== undefined) encabezados['Content-Type'] = 'application/json';

  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), limiteMs);
  try {
    const respuesta = await fetch(`${API_URL}${ruta}`, {
      method: metodo,
      headers: encabezados,
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal: control.signal,
    });
    if (!respuesta.ok) {
      // P21: la sesión real ya no vale (cerrada en otro lado o revocada): la app vuelve a la entrada.
      if (respuesta.status === 401 && tokenSesion && (como === usuarioActual || como === CON_SESION) && !admin) alTerminarSesion?.();
      throw await errorDe(respuesta);
    }
    if (respuesta.status === 204) return undefined as T;
    return (await respuesta.json()) as T;
  } catch (error) {
    if (error instanceof ErrorApi) throw error;
    throw new ErrorApi('red');
  } finally {
    clearTimeout(temporizador);
  }
}

/** Turno por voz: la grabación va tal cual en el cuerpo y no se guarda en ningún lado (CLAUDE.md, regla 1). */
async function pedirConAudio<T>(ruta: string, grabacion: Grabacion): Promise<T> {
  const encabezados: Record<string, string> = { Accept: 'application/json', 'Content-Type': grabacion.tipo, ...firma(usuarioActual) };
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), TIEMPO_LIMITE_VOZ_MS);
  try {
    const respuesta = await fetch(`${API_URL}${ruta}`, {
      method: 'POST',
      headers: encabezados,
      body: grabacion.cuerpo,
      signal: control.signal,
    });
    if (!respuesta.ok) throw await errorDe(respuesta);
    return (await respuesta.json()) as T;
  } catch (error) {
    if (error instanceof ErrorApi) throw error;
    throw new ErrorApi('red');
  } finally {
    clearTimeout(temporizador);
  }
}

const persona = (id: string) => `/personas/${encodeURIComponent(id)}`;

export const api = {
  get url(): string {
    return API_URL;
  },
  salud: () => pedir<Salud>('GET', '/health', undefined, null),
  /** P21 (modo real, docs/01 §9): cuentas propias. Las de registro y entrada van sin sesión. */
  cuentas: {
    aviso: () => pedir<{ version: string }>('GET', '/cuentas/aviso', undefined, null),
    registrarPersona: (datos: RegistroPersona) => pedir<SesionReal>('POST', '/cuentas/registro/persona', datos, null),
    registrarCuidador: (datos: RegistroCuidador) => pedir<SesionReal & { persona_id: string }>('POST', '/cuentas/registro/cuidador', datos, null),
    entrar: (identificador: string, credencial: string) =>
      pedir<SesionReal & { aviso_aceptado: boolean }>('POST', '/cuentas/entrar', { identificador, credencial }, null),
    invitacion: (codigo: string, contrasena: string, avisoVersion: string) =>
      pedir<SesionReal>('POST', '/cuentas/invitacion', { codigo, contrasena, aviso_version: avisoVersion }, null),
    yo: () => pedir<{ usuario: UsuarioDemo; aviso_aceptado: boolean; aviso_version: string }>('GET', '/cuentas/yo', undefined, CON_SESION),
    aceptarAviso: (version: string) => pedir<{ aviso_aceptado: boolean }>('POST', '/cuentas/aviso', { version }, CON_SESION),
    salir: () => pedir<void>('POST', '/cuentas/salir', undefined, CON_SESION),
    cambiarPin: (personaId: string, pin: string) =>
      pedir<{ persona_id: string; pin_cambiado_en: string }>('PUT', `${persona(personaId)}/pin`, { pin }),
    /** P23 (docs/03 caso 28): el teléfono del familiar o de Coordinación para avisos push; la API lo borra al salir. */
    registrarAparato: (token: string) => pedir<void>('PUT', '/cuentas/aparato', { token }, CON_SESION),
    borrarAparato: () => pedir<void>('DELETE', '/cuentas/aparato', undefined, CON_SESION),
    /** P24 (#74): el familiar cambia su propio teléfono de contacto. */
    cambiarTelefono: (telefono: string) => pedir<{ cambiado: boolean }>('PUT', '/cuentas/telefono', { telefono }, CON_SESION),
    /** P23, «Olvidé mi PIN» (caso 27): responde igual exista o no la cuenta y no dice a qué correo. */
    pedirCodigo: (telefono: string) => pedir<{ pedido: boolean }>('POST', '/cuentas/recuperar', { telefono }, null),
    ponerPinConCodigo: (telefono: string, codigo: string, pin: string) =>
      pedir<SesionReal & { aviso_aceptado: boolean }>('POST', '/cuentas/recuperar/pin', { telefono, codigo, pin }, null),
  },
  usuarios: () => pedir<UsuarioDemo[]>('GET', '/demo/usuarios'),
  /** Panel de demo: solo existe con la API en modo demo. */
  demo: {
    reloj: () => pedir<RelojDemo>('GET', '/demo/reloj', undefined, USUARIO_PANEL),
    adelantar: (horas: number) => pedir<AdelantoDemo>('POST', '/demo/reloj', { horas }, USUARIO_PANEL),
    proximoVencimiento: () => pedir<AdelantoDemo>('POST', '/demo/reloj/proximo-vencimiento', undefined, USUARIO_PANEL),
    reiniciar: () => pedir<ReinicioDemo>('POST', '/demo/reset', undefined, USUARIO_PANEL),
    bitacora: () => pedir<Bitacora>('GET', '/demo/bitacora', undefined, USUARIO_PANEL),
    enlaces: () => pedir<EnlaceActivacion[]>('GET', '/demo/enlaces', undefined, USUARIO_PANEL),
  },
  /** El contacto nuevo todavía no tiene cuenta: va sin X-Demo-User, solo con el token del correo simulado. */
  activarContacto: (token: string) =>
    pedir<{ familiar_id: string; estado: string }>('POST', '/contactos/activar', { token }, null),

  persona: (id: string) => pedir<ResumenPersona>('GET', persona(id)),
  consentimientos: (id: string) => pedir<EstadoConsentimiento[]>('GET', `${persona(id)}/consentimientos`),
  cambiarConsentimiento: (id: string, tipo: TipoConsentimiento, vigente: boolean, confirmoConsecuencia = false) =>
    pedir<EstadoConsentimiento>('PUT', `${persona(id)}/consentimientos/${tipo}`, {
      vigente,
      confirmo_consecuencia: confirmoConsecuencia,
    }),
  vinculos: (id: string) => pedir<VinculoPersona[]>('GET', `${persona(id)}/vinculos`),
  elegirContactoDificil: (id: string, eleccion: EleccionContactoDificil) =>
    pedir<ContactoDificil | null>('PUT', `${persona(id)}/contacto-dificil`, eleccion),
  registrarDomicilio: (id: string, domicilio: string) =>
    pedir<{ domicilio_emergencia: string }>('PUT', `${persona(id)}/domicilio-emergencia`, { domicilio }),
  responderFormulario: (id: string, campo: CampoFormulario, valor: string) =>
    pedir<RasgoFicha>('POST', `${persona(id)}/ficha`, { campo, valor }),
  /** En modo real (P21) trae el código de invitación, que se muestra una sola vez. */
  darDeAltaContacto: (id: string, datos: ContactoNuevo) =>
    pedir<AltaContacto>('POST', `${persona(id)}/contactos`, datos),
  confirmarToma: (id: string, medicamentoId: number) =>
    pedir<{ medicamento_id: number; fecha: string }>('POST', `${persona(id)}/medicamentos/${medicamentoId}/tomas`),
  borrarHistorial: (id: string) => pedir<{ sesiones_borradas: number }>('DELETE', `${persona(id)}/historial`),
  alertas: () => pedir<{ alertas: VistaAlerta[] }>('GET', '/alertas'),
  coordinacion: () => pedir<PerfilCoordinacion>('GET', '/coordinacion'),
  indicadoresCoordinacion: () => pedir<IndicadoresCoordinacion>('GET', '/coordinacion/indicadores'),
  alerta: (alertaId: number) => pedir<DetalleAlerta>('GET', `/alertas/${alertaId}`),
  abrirAlerta: (alertaId: number) => pedir<VistaAlerta>('POST', `/alertas/${alertaId}/abrir`),
  registrarAccion: (alertaId: number, tipo: string, nota?: string) =>
    pedir<VistaAlerta>('POST', `/alertas/${alertaId}/accion`, nota ? { tipo, nota } : { tipo }),
  decidirVinculo: (id: string, familiarId: string, decision: DecisionVinculo) =>
    pedir<{ familiar_id: string; estado: string; orden: number | null }>(
      'PUT',
      `${persona(id)}/vinculos/${encodeURIComponent(familiarId)}`,
      { decision },
    ),
  /** P22 (#55): «Pedir a {nombre} que me llame» (la misma R1 que pedirlo en la plática). */
  pedirLlamada: (id: string, familiarId: string) =>
    pedir<{ alerta_id: number | null; familiar: string; avisado: boolean }>('POST', `${persona(id)}/pedir-llamada`, { familiar_id: familiarId }),
  pedirContacto: (id: string, nombre: string) =>
    pedir<{ alerta_id: number; principal: string }>('POST', `${persona(id)}/solicitudes-contacto`, { nombre }),
  pausar: (id: string, dias: number | null) =>
    pedir<{ pausa_hasta: string | null }>('PUT', `${persona(id)}/pausa`, dias === null ? {} : { dias }),
  senales: (id: string) => pedir<SenalPlatica[]>('GET', `${persona(id)}/senales`),
  noEraAsi: (id: string, sesionId: number) =>
    pedir<{ sesion_id: number; corregida_por_persona: boolean }>('PUT', `${persona(id)}/senales/${sesionId}/no-era-asi`),
  ficha: (id: string) => pedir<RasgoFicha[]>('GET', `${persona(id)}/ficha`),
  /** P20 (#44): la persona → `confirmado`; su familiar principal → `propuesto` (lo decide la API por quién lo pide). */
  agregarRasgo: (id: string, campo: CampoFicha, valor: string) => pedir<RasgoFicha>('POST', `${persona(id)}/ficha`, { campo, valor }),
  decidirRasgo: (id: string, rasgoId: number, decision: 'confirmar' | 'rechazar') =>
    pedir<RasgoFicha>('POST', `${persona(id)}/ficha/${rasgoId}/${decision}`),
  borrarRasgo: (id: string, rasgoId: number) => pedir<void>('DELETE', `${persona(id)}/ficha/${rasgoId}`),
  editarRasgo: (id: string, rasgoId: number, valor: string) =>
    pedir<RasgoFicha>('PUT', `${persona(id)}/ficha/${rasgoId}`, { valor }),
  descartarRasgo: (id: string, rasgoId: number) => pedir<RasgoFicha>('POST', `${persona(id)}/ficha/${rasgoId}/descartar`),

  familiarPersonas: () => pedir<PersonaDeFamiliar[]>('GET', '/familiar/personas'),
  /** P24 (#73): quién lo agregó como contacto y espera que acepte. */
  familiarInvitaciones: () => pedir<InvitacionFamiliar[]>('GET', '/familiar/invitaciones'),
  responderInvitacion: (personaId: string, acepta: boolean) =>
    pedir<{ persona_id: string; estado: string }>('POST', `/familiar/invitaciones/${personaId}`, { acepta }),
  /** P24 (#74): el principal corrige el teléfono de un contacto que aún no tiene cuenta. */
  cambiarTelefonoContacto: (id: string, familiarId: string, telefono: string) =>
    pedir<{ familiar_id: string; cambiado: boolean }>('PUT', `${persona(id)}/contactos/${familiarId}/telefono`, { telefono }),
  tendencia: (id: string) => pedir<Tendencia>('GET', `/mis/tendencia/${encodeURIComponent(id)}`),
  continuidad: (id: string) => pedir<Continuidad>('GET', `/mis/continuidad/${encodeURIComponent(id)}`),
  lineaBase: (id: string) => pedir<LineaBase>('GET', `/mis/linea-base/${encodeURIComponent(id)}`),
  evolucion: (id: string) => pedir<Evolucion>('GET', `/mis/evolucion/${encodeURIComponent(id)}`),
  /** P19, panel del familiar: 2 semanas (14 días) o 4 (28). */
  senalesPeriodo: (id: string, dias: 14 | 28) => pedir<SenalesPeriodo>('GET', `/mis/senales/${encodeURIComponent(id)}?dias=${dias}`),
  continuidadSemanal: (id: string, semanas: 2 | 4) =>
    pedir<ContinuidadSemanal>('GET', `/mis/continuidad-semanal/${encodeURIComponent(id)}?semanas=${semanas}`),
  eventos: (id: string, dias: 14 | 28) => pedir<EventosDePersona>('GET', `/mis/eventos/${encodeURIComponent(id)}?dias=${dias}`),
  pendientes: () => pedir<Pendientes>('GET', '/mis/pendientes'),
  medicamentos: (id: string) => pedir<MedicamentosDeHoy>('GET', `${persona(id)}/medicamentos`),
  /** P19: la persona lo agrega (activo) o su familiar principal lo propone (ella confirma). */
  agregarMedicamento: (id: string, nombre: string, hora: string) =>
    pedir<MedicamentoVista>('POST', `${persona(id)}/medicamentos`, { nombre, hora }),
  cambiarHoraMedicamento: (id: string, medicamentoId: number, hora: string) =>
    pedir<MedicamentoVista>('PUT', `${persona(id)}/medicamentos/${medicamentoId}`, { hora }),
  quitarMedicamento: (id: string, medicamentoId: number) =>
    pedir<MedicamentoVista>('DELETE', `${persona(id)}/medicamentos/${medicamentoId}`),
  decidirMedicamento: (id: string, medicamentoId: number, decision: 'confirmar' | 'rechazar') =>
    pedir<MedicamentoVista>('POST', `${persona(id)}/medicamentos/${medicamentoId}/${decision}`),
  apoyoHumano: (id: string) => pedir<VistaAlerta>('POST', `${persona(id)}/apoyo-humano`),

  iniciarPlatica: () => pedir<RespuestaInicio>('POST', '/sesiones/iniciar'),
  turno: (sesionId: string, texto: string) =>
    pedir<RespuestaTurno>('POST', `/sesiones/${encodeURIComponent(sesionId)}/turno`, { texto }),
  /** Sin usuario: la app lo pregunta al abrir. */
  estadoVoz: () => pedir<EstadoVozServidor>('GET', '/voz/estado', undefined, null),
  /** `voz`: «dora» o «alex» (las de `estadoVoz().voces`); sin ella, la de omisión del servidor. */
  vozDeCochi: (texto: string, voz?: string) =>
    pedir<AudioDeCochi>('POST', '/voz/cochi', voz ? { texto, voz } : { texto }, usuarioActual, TIEMPO_LIMITE_VOZ_COCHI_MS),
  turnoVoz: (sesionId: string, grabacion: Grabacion) =>
    pedirConAudio<RespuestaTurnoVoz>(`/sesiones/${encodeURIComponent(sesionId)}/turno-voz`, grabacion),
  terminarPlatica: (sesionId: string) =>
    pedir<RespuestaCierre>('POST', `/sesiones/${encodeURIComponent(sesionId)}/terminar`),

  /** Administración (P18): con la sesión que da la contraseña, nunca con X-Demo-User. */
  admin: {
    entrar: async (clave: string) => {
      const r = await pedir<{ sesion: string; vence_en_s: number }>('POST', '/admin/entrar', { clave }, null);
      sesionAdmin = r.sesion;
      return r;
    },
    salir: async () => {
      try {
        await pedir<{ ok: boolean }>('POST', '/admin/salir', undefined, null, TIEMPO_LIMITE_MS, true);
      } finally {
        sesionAdmin = null;
      }
    },
    resumen: () => pedir<ResumenAdmin>('GET', '/admin', undefined, null, TIEMPO_LIMITE_MS, true),
    cambiarInterruptor: (clave: Interruptor, valor: boolean) =>
      pedir<InterruptoresAdmin>('PUT', `/admin/interruptores/${clave}`, { valor }, null, TIEMPO_LIMITE_MS, true),
    probarIa: () => pedir<PruebaIA>('POST', '/admin/probar-ia', undefined, null, 15_000, true),
  },
};

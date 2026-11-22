/**
 * API falsa en memoria para las pruebas de pantallas: guarda el estado, registra cada llamada y responde como la
 * real en lo que importa (409 `confirmo_consecuencia` al retirar el aviso en crisis, 409 del domicilio sin permiso).
 */
import type {
  AlertaVista,
  ContactoDificil,
  EstadoConsentimiento,
  RasgoFicha,
  RespuestaCierre,
  RespuestaInicio,
  RespuestaTurno,
  ResumenPersona,
  SenalPlatica,
  TipoConsentimiento,
  UsuarioDemo,
  VinculoPersona,
} from '../src/api/client';

export const TIPOS: TipoConsentimiento[] = [
  'compartir_familiar',
  'medicamentos',
  'ubicacion',
  'escalamiento_coordinacion',
  'aviso_en_crisis',
  'domicilio_emergencia',
];
const HOY = '2026-11-23T09:00:00-06:00';
const EN_UN_ANIO = '2027-11-23T09:00:00-06:00';

export type Llamada = { metodo: string; ruta: string; cuerpo?: unknown };

export const FRASES = ['Amanecí tranquila, salí a caminar al jardín.', 'Avísale a mi hija que me hable.'];

/** Plática simulada: lo que contesta Cochi lo decide cada prueba (`responder`). */
export type Platica = {
  inicio: Partial<RespuestaInicio>;
  responder: (texto: string) => Partial<RespuestaTurno> | Promise<Partial<RespuestaTurno>>;
  cierre: Partial<RespuestaCierre>;
};

const turno = (respuesta: string): RespuestaTurno => ({
  respuesta,
  modo_crisis: false,
  nivel_crisis: 'ninguno',
  banner: null,
  esperando_confirmacion: false,
});

export function permiso(tipo: TipoConsentimiento, vigente: boolean, extra: Partial<EstadoConsentimiento> = {}) {
  return {
    tipo,
    vigente,
    otorgado_en: vigente ? '2026-10-14T09:00:00-06:00' : null,
    vence_en: vigente ? '2027-10-14T09:00:00-06:00' : null,
    revocado_en: null,
    ...extra,
  };
}

export function persona(id: string, nombre: string, activos: TipoConsentimiento[], extra: Partial<ResumenPersona> = {}) {
  return {
    resumen: {
      id,
      nombre,
      nombre_pila: nombre,
      permisos_activos: activos,
      proximo_recordatorio: null,
      pausa_hasta: null,
      configuracion_pendiente: false,
      contacto_dificil: null,
      domicilio_emergencia: null,
      ...extra,
    } as ResumenPersona,
    consentimientos: TIPOS.map(t => permiso(t, activos.includes(t))) as EstadoConsentimiento[],
    vinculos: [] as VinculoPersona[],
    alertas: [] as AlertaVista[],
    senales: [] as SenalPlatica[],
    ficha: [] as RasgoFicha[],
    platica: {
      inicio: {},
      responder: () => ({}),
      cierre: {},
    } as Platica,
    sesiones: 3, // pláticas guardadas (sin texto), para «Borrar mi historial»
  };
}

export function crearApiFalsa(inicial: ReturnType<typeof persona>, usuarios: UsuarioDemo[] = []) {
  const { platica, ...datos } = inicial;
  const estado = { ...structuredClone(datos), platica }; // la plática (con funciones) va por referencia
  const llamadas: Llamada[] = [];
  const fallas = new Map<string, number>(); // ruta → código de error que responde
  let sesiones = 0;
  const id = estado.resumen.id;
  const base = `/personas/${id}`;

  const responder = (status: number, cuerpo?: unknown) =>
    ({ ok: status < 300, status, json: async () => cuerpo }) as Response;
  const consentimiento = (tipo: string) => estado.consentimientos.find(c => c.tipo === tipo)!;
  const sincronizar = () => {
    estado.resumen.permisos_activos = estado.consentimientos.filter(c => c.vigente).map(c => c.tipo);
  };

  const fetchFalso = jest.fn(async (url: string, opciones?: RequestInit) => {
    const ruta = url.replace(/^https?:\/\/[^/]+/, '');
    const metodo = opciones?.method ?? 'GET';
    const cuerpo = opciones?.body ? JSON.parse(opciones.body as string) : undefined;
    llamadas.push({ metodo, ruta, cuerpo });
    const falla = fallas.get(ruta);
    if (falla) return responder(falla, { detail: 'texto del servidor que la app no muestra' });

    if (metodo === 'GET') {
      if (ruta === '/demo/usuarios') return responder(200, usuarios);
      if (ruta === '/health') return responder(200, { status: 'ok', app: 'x', modo: 'demo' });
      if (ruta === base) return responder(200, estado.resumen);
      if (ruta === `${base}/consentimientos`) return responder(200, estado.consentimientos);
      if (ruta === `${base}/vinculos`) return responder(200, estado.vinculos);
      if (ruta === '/alertas') return responder(200, { alertas: estado.alertas });
      if (ruta === `${base}/senales`) return responder(200, estado.senales);
      if (ruta === `${base}/ficha`) return responder(200, estado.ficha);
    }
    const cambio = ruta.match(/^\/personas\/[^/]+\/consentimientos\/(\w+)$/);
    if (metodo === 'PUT' && cambio) {
      const c = consentimiento(cambio[1]);
      if (c.tipo === 'aviso_en_crisis' && c.vigente && !cuerpo.vigente && !cuerpo.confirmo_consecuencia) {
        return responder(409, { detail: { requiere: 'confirmo_consecuencia', mensaje: '…' } });
      }
      if (cuerpo.vigente && !c.vigente) Object.assign(c, { vigente: true, otorgado_en: HOY, vence_en: EN_UN_ANIO, revocado_en: null });
      else if (!cuerpo.vigente && c.vigente) Object.assign(c, { vigente: false, revocado_en: HOY });
      if (c.tipo === 'domicilio_emergencia' && !c.vigente) estado.resumen.domicilio_emergencia = null;
      estado.resumen.configuracion_pendiente = false;
      sincronizar();
      return responder(200, c);
    }
    if (metodo === 'PUT' && ruta === `${base}/contacto-dificil`) {
      const contacto: ContactoDificil | null =
        cuerpo.tipo === null
          ? null
          : cuerpo.tipo === 'coordinacion'
            ? { tipo: 'coordinacion', id: 'C-COY01', nombre_pila: null }
            : { tipo: 'familiar', id: cuerpo.familiar_id, nombre_pila: 'X' };
      estado.resumen.contacto_dificil = contacto;
      return responder(200, contacto);
    }
    if (metodo === 'PUT' && ruta === `${base}/domicilio-emergencia`) {
      if (!consentimiento('domicilio_emergencia').vigente) return responder(409, { detail: '…' });
      estado.resumen.domicilio_emergencia = cuerpo.domicilio;
      return responder(200, { domicilio_emergencia: cuerpo.domicilio });
    }
    if (metodo === 'POST' && ruta === `${base}/ficha`) {
      if (cuerpo.campo === 'nombre_preferido') estado.resumen.nombre = cuerpo.valor;
      return responder(201, { id: 1, ...cuerpo, origen: 'formulario', estado: 'confirmado', editado_por: null, confirmado_en: HOY });
    }
    if (metodo === 'POST' && ruta === `${base}/contactos`) return responder(201, { familiar_id: 'F-NUEVO', estado: 'invitado' });
    const vinculo = ruta.match(/^\/personas\/[^/]+\/vinculos\/([^/]+)$/);
    if (metodo === 'PUT' && vinculo) {
      const v = estado.vinculos.find(x => x.familiar_id === vinculo[1])!;
      const siguiente = Math.max(0, ...estado.vinculos.map(x => (x.estado === 'autorizado' ? (x.orden ?? 0) : 0))) + 1;
      if (cuerpo.decision === 'rechazar' || cuerpo.decision === 'revocar') Object.assign(v, { estado: 'revocado', orden: null });
      else Object.assign(v, { estado: 'autorizado', orden: siguiente });
      return responder(200, { familiar_id: v.familiar_id, estado: v.estado, orden: v.orden });
    }
    if (metodo === 'POST' && ruta === `${base}/solicitudes-contacto`) {
      const principal = estado.vinculos.find(x => x.estado === 'autorizado' && x.orden === 1)?.nombre_pila;
      return responder(201, { alerta_id: 9, principal });
    }
    if (metodo === 'PUT' && ruta === `${base}/pausa`) {
      const dia = 24 * 60 * 60 * 1000;
      estado.resumen.pausa_hasta = cuerpo.dias ? new Date(Date.parse(HOY) + cuerpo.dias * dia).toISOString() : null;
      return responder(200, { pausa_hasta: estado.resumen.pausa_hasta });
    }
    const correccion = ruta.match(/^\/personas\/[^/]+\/senales\/(\d+)\/no-era-asi$/);
    if (metodo === 'PUT' && correccion) {
      estado.senales.find(s => s.sesion_id === Number(correccion[1]))!.corregida_por_persona = true;
      return responder(200, { sesion_id: Number(correccion[1]), corregida_por_persona: true });
    }
    const rasgo = ruta.match(/^\/personas\/[^/]+\/ficha\/(\d+)(?:\/(confirmar|rechazar))?$/);
    if (rasgo && metodo === 'POST') {
      const r = estado.ficha.find(x => x.id === Number(rasgo[1]))!;
      r.estado = rasgo[2] === 'confirmar' ? 'confirmado' : 'rechazado';
      return responder(200, r);
    }
    if (rasgo && metodo === 'DELETE') {
      estado.ficha = estado.ficha.filter(x => x.id !== Number(rasgo[1]));
      return responder(204);
    }
    if (metodo === 'POST' && ruta === '/sesiones/iniciar') {
      sesiones += 1;
      return responder(200, {
        sesion_id: `s${sesiones}`,
        saludo: `¡Hola, ${estado.resumen.nombre}! ¿Cómo amaneció?`,
        consentimiento: true,
        esperando_confirmacion: false,
        frases_sugeridas: FRASES,
        ...estado.platica.inicio,
      });
    }
    const enPlatica = ruta.match(/^\/sesiones\/([^/]+)\/(turno|terminar)$/);
    if (metodo === 'POST' && enPlatica?.[2] === 'turno') {
      return responder(200, { ...turno('Qué gusto platicar con usted.'), ...(await estado.platica.responder(cuerpo.texto)) });
    }
    if (metodo === 'POST' && enPlatica?.[2] === 'terminar') {
      return responder(200, {
        cierre: 'Guardé solo cómo se sintió hoy, no lo que me contó.',
        guardada: true,
        modo_crisis: false,
        banner: null,
        ...estado.platica.cierre,
      });
    }
    const toma = ruta.match(/^\/personas\/[^/]+\/medicamentos\/(\d+)\/tomas$/);
    if (metodo === 'POST' && toma) {
      if (estado.resumen.proximo_recordatorio?.medicamento_id === Number(toma[1])) estado.resumen.proximo_recordatorio.confirmada = true;
      return responder(201, { medicamento_id: Number(toma[1]), fecha: HOY });
    }
    if (metodo === 'DELETE' && ruta === `${base}/historial`) {
      const borradas = estado.sesiones;
      estado.sesiones = 0;
      return responder(200, { sesiones_borradas: borradas });
    }
    throw new TypeError(`ruta no simulada: ${metodo} ${ruta}`);
  });

  global.fetch = fetchFalso as unknown as typeof fetch;
  return {
    estado,
    llamadas,
    cambios: () => llamadas.filter(l => l.metodo !== 'GET'),
    fallar: (ruta: string, codigo: number) => fallas.set(ruta, codigo),
  };
}

/**
 * API falsa en memoria para las pruebas de pantallas: guarda el estado, registra cada llamada y responde como la
 * real en lo que importa (409 `confirmo_consecuencia` al retirar el aviso en crisis, 409 del domicilio sin permiso).
 */
import type {
  AlertaVista,
  ContactoDificil,
  EstadoConsentimiento,
  MedicamentoVista,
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
  /** Turno por voz: lo que «entiende» el servicio de voz de una grabación de `bytes`, o el error con su motivo. */
  oir: (bytes: number) => string | { codigo: number; motivo: string };
  cierre: Partial<RespuestaCierre>;
};

export const LO_QUE_SE_OYO = 'Amanecí contenta, ya desayuné.';

/** El servicio de voz simulado: qué está listo y si la voz de Cochi falla. */
export type VozSimulada = { voz_a_texto: boolean; voz_de_cochi: boolean; falla_cochi?: boolean };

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
    medicamentos: [] as MedicamentoVista[], // P19: «Mis medicamentos»
    platica: {
      inicio: {},
      responder: () => ({}),
      oir: () => LO_QUE_SE_OYO,
      cierre: {},
    } as Platica,
    sesiones: 3, // pláticas guardadas (sin texto), para «Borrar mi historial»
    voz: { voz_a_texto: true, voz_de_cochi: false } as VozSimulada, // sin voz del servidor: la del aparato
  };
}

export function crearApiFalsa(inicial: ReturnType<typeof persona>, usuarios: UsuarioDemo[] = []) {
  const { platica, ...datos } = inicial;
  const estado = { ...structuredClone(datos), platica }; // la plática (con funciones) va por referencia
  const llamadas: Llamada[] = [];
  const fallas = new Map<string, number>(); // ruta → código de error que responde
  let sesiones = 0;
  let voces = 0;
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
    const tipo = (opciones?.headers as Record<string, string> | undefined)?.['Content-Type'] ?? '';
    // Un turno por voz manda la grabación tal cual: de ella solo se registra el tipo y el tamaño.
    const cuerpo = !opciones?.body
      ? undefined
      : tipo.startsWith('audio/')
        ? { tipo, bytes: (opciones.body as ArrayBuffer).byteLength }
        : JSON.parse(opciones.body as string);
    llamadas.push({ metodo, ruta, cuerpo });
    const falla = fallas.get(ruta);
    if (falla) return responder(falla, { detail: 'texto del servidor que la app no muestra' });

    if (metodo === 'GET') {
      if (ruta === '/demo/usuarios') return responder(200, usuarios);
      if (ruta === '/voz/estado')
        return responder(200, {
          voz_a_texto: estado.voz.voz_a_texto,
          voz_de_cochi: estado.voz.voz_de_cochi,
          voces: estado.voz.voz_de_cochi ? ['dora', 'alex'] : [],
        });
      if (ruta === '/health') return responder(200, { status: 'ok', app: 'x', modo: 'demo' });
      if (ruta === base) return responder(200, estado.resumen);
      if (ruta === `${base}/consentimientos`) return responder(200, estado.consentimientos);
      if (ruta === `${base}/vinculos`) return responder(200, estado.vinculos);
      if (ruta === '/alertas') return responder(200, { alertas: estado.alertas });
      if (ruta === `${base}/senales`) return responder(200, estado.senales);
      if (ruta === `${base}/ficha`) return responder(200, estado.ficha);
      if (ruta === `${base}/medicamentos`) {
        const visibles = estado.medicamentos.filter(m => m.estado === 'activo' || m.estado === 'propuesto');
        return responder(200, { medicamentos: visibles, hoy: { confirmadas: 0, programadas: visibles.filter(m => m.estado === 'activo').length } });
      }
    }
    // P19: medicamentos, como la API real (sin dosis; propuestas que la persona confirma o rechaza).
    if (metodo === 'POST' && ruta === `${base}/medicamentos`) {
      if (/\d+\s*(mg|ml|tabletas?)\b/i.test(cuerpo.nombre)) {
        return responder(422, { detail: { motivo: 'dosis', campos: ['nombre'], mensaje: 'texto del servidor que la app no muestra' } });
      }
      const nuevo: MedicamentoVista = {
        id: 100 + estado.medicamentos.length, nombre: cuerpo.nombre.trim(), hora: cuerpo.hora, activo: true, estado: 'activo', propuesto_por: null,
      };
      estado.medicamentos.push(nuevo);
      return responder(201, nuevo);
    }
    const unMedicamento = ruta.match(/^\/personas\/[^/]+\/medicamentos\/(\d+)(?:\/(confirmar|rechazar))?$/);
    if (unMedicamento) {
      const m = estado.medicamentos.find(x => x.id === Number(unMedicamento[1]))!;
      if (metodo === 'PUT') m.hora = cuerpo.hora;
      if (metodo === 'DELETE') Object.assign(m, { estado: 'retirado', activo: false });
      if (unMedicamento[2] === 'confirmar') Object.assign(m, { estado: 'activo', activo: true });
      if (unMedicamento[2] === 'rechazar') Object.assign(m, { estado: 'rechazado', activo: false });
      return responder(200, m);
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
      // Como la API real: lo que escribe la persona queda confirmado; nombre y trato reemplazan al anterior (P20).
      if (cuerpo.campo === 'nombre_preferido') estado.resumen.nombre = cuerpo.valor;
      if (cuerpo.campo === 'nombre_preferido' || cuerpo.campo === 'trato') estado.ficha = estado.ficha.filter(x => x.campo !== cuerpo.campo);
      const nuevo: RasgoFicha = { id: 100 + estado.ficha.length, ...cuerpo, origen: 'formulario', estado: 'confirmado', editado_por: null, confirmado_en: HOY };
      estado.ficha.push(nuevo);
      return responder(201, nuevo);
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
    if (metodo === 'POST' && ruta === `${base}/pedir-llamada`) {
      // Como la API real (P22): solo a un autorizado y con el permiso de compartir.
      const v = estado.vinculos.find(x => x.familiar_id === cuerpo.familiar_id);
      if (!v || v.estado !== 'autorizado') return responder(409, { detail: { motivo: 'no_autorizado' } });
      if (!consentimiento('compartir_familiar').vigente) return responder(409, { detail: { motivo: 'sin_consentimiento' } });
      return responder(201, { alerta_id: 11, familiar: v.nombre_pila, avisado: true });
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
    if (metodo === 'POST' && ruta === '/voz/cochi') {
      if (estado.voz.falla_cochi) return responder(503, { detail: { motivo: 'voz_no_disponible', mensaje: '…' } });
      voces += 1;
      return responder(200, { audio: `/voz/audio/token-${voces}`, duracion_s: 2.5 });
    }
    if (metodo === 'POST' && /^\/sesiones\/[^/]+\/turno-voz$/.test(ruta)) {
      const oido = estado.platica.oir(cuerpo.bytes);
      if (typeof oido !== 'string') return responder(oido.codigo, { detail: { motivo: oido.motivo, mensaje: 'texto del servidor que la app no muestra' } });
      return responder(200, { transcripcion: oido, ...turno('Qué gusto platicar con usted.'), ...(await estado.platica.responder(oido)) });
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

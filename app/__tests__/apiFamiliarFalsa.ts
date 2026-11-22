/** API falsa del familiar (P08): personas que acompaña, MIS, alertas y «Solicitar apoyo humano». */
import type {
  Continuidad,
  DetalleAlerta,
  Evolucion,
  LineaBase,
  MedicamentosDeHoy,
  PersonaDeFamiliar,
  RasgoFicha,
  Tendencia,
  VinculoPersona,
  VistaAlerta,
} from '../src/api/client';

export type MisDePersona = {
  tendencia: Tendencia;
  continuidad: Continuidad;
  lineaBase: LineaBase;
  evolucion: Evolucion;
  medicamentos: MedicamentosDeHoy | null; // null = sin el permiso `medicamentos` (403)
};

export type DatosFamiliar = {
  personas: PersonaDeFamiliar[];
  mis: Record<string, MisDePersona>;
  alertas: VistaAlerta[];
  detalles: Record<number, Pick<DetalleAlerta, 'eventos' | 'acciones'>>;
  pendientes: number[];
  apoyo: 200 | 409;
  fallaMedicamentos?: boolean; // el servidor responde 500
  vinculos: VinculoPersona[];
  ficha: RasgoFicha[];
};

export const CARMEN_DE_LUCIA: PersonaDeFamiliar = {
  persona_id: 'P-0012',
  alias: 'Doña Carmen',
  nombre_pila: 'Carmen',
  parentesco: 'hija',
  estado_vinculo: 'autorizado',
  orden: 1,
  principal: true,
  aviso: null,
  telefono: '+52 55 0000 0012',
};

export function misDeCarmen(): MisDePersona {
  const dia = (fecha: string, senal: string | null, mostrar_como: 'senal' | 'inconcluso' | 'sin_platica' = 'senal') => ({
    fecha,
    senal,
    mostrar_como,
  });
  return {
    tendencia: {
      dias: [
        dia('2026-11-17', 'tranquilidad'),
        dia('2026-11-18', 'alegría'),
        dia('2026-11-19', 'nostalgia'),
        dia('2026-11-20', null, 'sin_platica'),
        dia('2026-11-21', 'inconcluso', 'inconcluso'),
        dia('2026-11-22', 'tranquilidad'),
        dia('2026-11-23', 'tranquilidad'),
      ],
      resumen: { senal: 'tranquilidad', dias: 3, de: 7, confianza: 'media' },
    },
    continuidad: { dias_con_platica: 6, de: 7 },
    lineaBase: { disponible: true, cambios: [{ senal: 'tranquilidad', esta_semana: 3, habitual: 4.5, cambio: 'menos' }] },
    evolucion: { ayudo: 1, de: 2 },
    medicamentos: { medicamentos: [], hoy: { confirmadas: 1, programadas: 2 } },
  };
}

export function crearApiFamiliarFalsa(parcial: Partial<DatosFamiliar> = {}) {
  const datos: DatosFamiliar = {
    personas: [CARMEN_DE_LUCIA],
    mis: { 'P-0012': misDeCarmen() },
    alertas: [],
    detalles: {},
    vinculos: [],
    ficha: [],
    pendientes: [],
    apoyo: 200,
    ...parcial,
  };
  const llamadas: { metodo: string; ruta: string; cuerpo?: unknown }[] = [];
  const responder = (status: number, cuerpo?: unknown) => ({ ok: status < 300, status, json: async () => cuerpo }) as Response;

  const fetchFalso = jest.fn(async (url: string, opciones?: RequestInit) => {
    const ruta = url.replace(/^https?:\/\/[^/]+/, '');
    const metodo = opciones?.method ?? 'GET';
    const cuerpo = opciones?.body ? JSON.parse(opciones.body as string) : undefined;
    const usuario = (opciones?.headers as Record<string, string> | undefined)?.['X-Demo-User'] ?? '';
    llamadas.push({ metodo, ruta, cuerpo });
    if (ruta === '/familiar/personas') return responder(200, datos.personas);
    if (ruta === '/mis/pendientes') return responder(200, { pendientes: datos.pendientes.length, alertas: datos.pendientes });
    if (ruta === '/alertas') return responder(200, { alertas: datos.alertas });
    const enAlerta = ruta.match(/^\/alertas\/(\d+)(?:\/(abrir|accion))?$/);
    if (enAlerta) {
      const alerta = datos.alertas.find(x => x.id === Number(enAlerta[1]))!;
      const detalle = (datos.detalles[alerta.id] ??= { eventos: [], acciones: [] });
      const ahora = '2026-11-23T10:00:00-06:00';
      if (enAlerta[2] === 'abrir') {
        detalle.eventos.push({ fecha: ahora, de_estado: alerta.estado, a_estado: 'En revisión', motivo: null, actor_id: usuario, actor_tipo: 'familiar', actor_nombre: 'Ana' });
        Object.assign(alerta, { estado: 'En revisión', acciones_permitidas: alerta.acciones_permitidas.filter(x => x !== 'abrir') });
        return responder(200, alerta);
      }
      if (enAlerta[2] === 'accion') {
        detalle.acciones.push({ tipo: cuerpo.tipo, nota: cuerpo.nota ?? null, fecha: ahora, actor_id: usuario, actor_tipo: 'familiar', actor_nombre: 'Ana' });
        if (cuerpo.tipo === 'no_puedo_atender') {
          Object.assign(alerta, { responsable: { tipo: 'familiar', id: 'F-MARCO', nombre: 'Marco' }, inicio_responsable: ahora, acciones_permitidas: [] });
        } else {
          const estado = cuerpo.tipo === 'descarte' ? 'Descartada' : 'Atendida';
          Object.assign(alerta, { estado, abierta: false, cerrada_en: ahora, acciones_permitidas: [], segundos_restantes: null });
        }
        return responder(201, alerta);
      }
      return responder(200, { ...alerta, ...detalle });
    }
    const mis = ruta.match(/^\/mis\/(tendencia|continuidad|linea-base|evolucion)\/(.+)$/);
    if (mis) {
      const de = datos.mis[mis[2]];
      const clave = { tendencia: 'tendencia', continuidad: 'continuidad', 'linea-base': 'lineaBase', evolucion: 'evolucion' }[mis[1]] as keyof MisDePersona;
      return de ? responder(200, de[clave]) : responder(403, { detail: 'x' });
    }
    if (/^\/personas\/[^/]+\/vinculos$/.test(ruta)) return responder(200, datos.vinculos);
    if (/^\/personas\/[^/]+\/contactos$/.test(ruta) && metodo === 'POST') {
      datos.vinculos.push({ familiar_id: 'F-NUEVO', nombre_pila: cuerpo.nombre_pila, parentesco: cuerpo.parentesco, estado: 'invitado', orden: null, alta_por: 'familiar_principal' });
      return responder(201, { familiar_id: 'F-NUEVO', estado: 'invitado' });
    }
    if (/^\/personas\/[^/]+\/ficha$/.test(ruta)) return responder(200, datos.ficha);
    const rasgo = ruta.match(/^\/personas\/[^/]+\/ficha\/(\d+)(\/descartar)?$/);
    if (rasgo) {
      const r = datos.ficha.find(x => x.id === Number(rasgo[1]))!;
      if (rasgo[2]) Object.assign(r, { estado: 'rechazado', editado_por: usuario });
      else Object.assign(r, { valor: cuerpo.valor, estado: 'editado', editado_por: usuario, confirmado_en: null });
      return responder(200, r);
    }
    const meds = ruta.match(/^\/personas\/([^/]+)\/medicamentos$/);
    if (meds) {
      if (datos.fallaMedicamentos) return responder(500, { detail: 'x' });
      const m = datos.mis[meds[1]]?.medicamentos;
      return m ? responder(200, m) : responder(403, { detail: 'x' });
    }
    const apoyo = ruta.match(/^\/personas\/([^/]+)\/apoyo-humano$/);
    if (apoyo && metodo === 'POST') return responder(datos.apoyo, datos.apoyo === 200 ? datos.alertas[0] : { detail: 'x' });
    throw new TypeError(`ruta no simulada: ${metodo} ${ruta}`);
  });
  global.fetch = fetchFalso as unknown as typeof fetch;
  return { datos, llamadas };
}

/** Alerta completa como la ve un familiar (docs/API.md), con lo que cada prueba quiera cambiar. */
export function vista(parcial: Partial<VistaAlerta> = {}): VistaAlerta {
  return {
    id: 3,
    persona_id: 'P-0012',
    persona_alias: 'Doña Carmen',
    persona_nombre_pila: 'Carmen',
    regla: 'R2',
    nivel: 2,
    estado: 'Notificada',
    abierta: true,
    responsable: { tipo: 'familiar', id: 'F-ANA', nombre: 'Ana' },
    recibieron: [{ id: 'F-ANA', nombre: 'Ana' }],
    creada_en: '2026-11-23T09:00:00-06:00',
    inicio_responsable: '2026-11-23T09:00:00-06:00',
    vence_en: '2026-11-23T15:00:00-06:00',
    segundos_restantes: 21600,
    cerrada_en: null,
    cerrada_por: null,
    motivo_cierre: null,
    acciones_permitidas: ['llame', 'visite', 'descarte', 'no_puedo_atender', 'intento_contacto', 'abrir'],
    contacto_solicitado: null,
    telefono: '+52 55 0000 0012',
    ...parcial,
  };
}

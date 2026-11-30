/** API falsa del familiar (P08): personas que acompaña, MIS, alertas y «Solicitar apoyo humano». */
import type {
  InvitacionFamiliar,
  Continuidad,
  DetalleAlerta,
  DiaConSenal,
  EventosDePersona,
  Evolucion,
  LineaBase,
  MedicamentosDeHoy,
  PersonaDeFamiliar,
  RasgoFicha,
  SemanaDePlatica,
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
  /** P19: 28 días (del más antiguo a hoy) y 4 semanas; la API falsa recorta a 14 días o 2 semanas. */
  senales: DiaConSenal[];
  semanas: SemanaDePlatica[];
  eventos: EventosDePersona;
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
  invitaciones?: InvitacionFamiliar[]; // P24 (#73)
  conCuenta?: string[]; // P24 (#74): contactos cuyo teléfono no corrige el principal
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
  telefono: '5500000012',
};

/** 21 días antes de la semana de la tendencia (27 oct–16 nov): tranquilidad casi diario, un día sin plática por semana. */
function diasPrevios(): DiaConSenal[] {
  const lista: DiaConSenal[] = [];
  for (let i = 0; i < 21; i++) {
    const fecha = new Date(Date.UTC(2026, 9, 27 + i)).toISOString().slice(0, 10);
    lista.push(i % 7 === 3 ? { fecha, senal: null, mostrar_como: 'sin_platica' } : { fecha, senal: i % 7 === 5 ? 'soledad' : 'tranquilidad', mostrar_como: 'senal' });
  }
  return lista;
}

export function misDeCarmen(): MisDePersona {
  const dia = (fecha: string, senal: string | null, mostrar_como: 'senal' | 'inconcluso' | 'sin_platica' = 'senal') => ({
    fecha,
    senal,
    mostrar_como,
  });
  const semana = [
    dia('2026-11-17', 'tranquilidad'),
    dia('2026-11-18', 'alegría'),
    dia('2026-11-19', 'nostalgia'),
    dia('2026-11-20', null, 'sin_platica'),
    dia('2026-11-21', 'inconcluso', 'inconcluso'),
    dia('2026-11-22', 'tranquilidad'),
    dia('2026-11-23', 'tranquilidad'),
  ];
  return {
    senales: [...diasPrevios(), ...semana],
    semanas: [
      { desde: '2026-10-27', hasta: '2026-11-02', dias_con_platica: 6, de: 7 },
      { desde: '2026-11-03', hasta: '2026-11-09', dias_con_platica: 6, de: 7 },
      { desde: '2026-11-10', hasta: '2026-11-16', dias_con_platica: 4, de: 7 },
      { desde: '2026-11-17', hasta: '2026-11-23', dias_con_platica: 6, de: 7 },
    ],
    eventos: {
      con_medicamentos: true,
      eventos: [
        { tipo: 'medicamento', fecha: '2026-11-23T19:31:00-06:00', medicamento: 'Calcio' },
        { tipo: 'platica', fecha: '2026-11-23T09:12:00-06:00', senal: 'tranquilidad', mostrar_como: 'senal', confianza: 'alta' },
        { tipo: 'accion', fecha: '2026-11-22T18:40:00-06:00', alerta_id: 3, regla: 'R2', accion: 'llame', quien: { tipo: 'familiar', nombre: 'Lucía' } },
        { tipo: 'alerta', fecha: '2026-11-22T18:40:00-06:00', alerta_id: 3, regla: 'R2', nivel: 2, de_estado: 'Notificada', a_estado: 'Atendida', quien: { tipo: 'familiar', nombre: 'Lucía' } },
        { tipo: 'alerta', fecha: '2026-11-22T18:00:00-06:00', alerta_id: 3, regla: 'R2', nivel: 2, de_estado: 'Nueva', a_estado: 'Notificada', quien: { tipo: 'sistema', nombre: null } },
        { tipo: 'platica', fecha: '2026-11-21T10:00:00-06:00', senal: 'tristeza', mostrar_como: 'inconcluso' },
        { tipo: 'permiso', fecha: '2026-11-21T09:00:00-06:00', permiso: 'medicamentos', otorgado: true },
        { tipo: 'sin_platica', fecha: '2026-11-20T00:00:00-06:00', dia: '2026-11-20' },
        { tipo: 'contacto', fecha: '2026-11-19T12:00:00-06:00', quien: { tipo: 'familiar', nombre: 'Jorge' }, parentesco: 'sobrino', estado: 'autorizado' },
        { tipo: 'platica', fecha: '2026-11-19T08:30:00-06:00', senal: null, mostrar_como: 'corregida' },
      ],
    },
    tendencia: {
      dias: semana,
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
    const serie = ruta.match(/^\/mis\/(senales|continuidad-semanal|eventos)\/([^?]+)\?(dias|semanas)=(\d+)$/);
    if (serie) {
      const de = datos.mis[serie[2]];
      if (!de) return responder(403, { detail: 'x' });
      const n = Number(serie[4]);
      if (serie[1] === 'senales') return responder(200, { dias: de.senales.slice(-n) });
      if (serie[1] === 'continuidad-semanal') return responder(200, { semanas: de.semanas.slice(-n) });
      // Eventos de los últimos `n` días hasta el 23/11 (hoy en la demo falsa).
      const desde = new Date(Date.UTC(2026, 10, 23 - n + 1)).toISOString().slice(0, 10);
      return responder(200, { ...de.eventos, eventos: de.eventos.eventos.filter(e => e.fecha.slice(0, 10) >= desde) });
    }
    const mis = ruta.match(/^\/mis\/(tendencia|continuidad|linea-base|evolucion)\/(.+)$/);
    if (mis) {
      const de = datos.mis[mis[2]];
      const clave = { tendencia: 'tendencia', continuidad: 'continuidad', 'linea-base': 'lineaBase', evolucion: 'evolucion' }[mis[1]] as keyof MisDePersona;
      return de ? responder(200, de[clave]) : responder(403, { detail: 'x' });
    }
    if (/^\/personas\/[^/]+\/vinculos$/.test(ruta)) return responder(200, datos.vinculos);
    // P24: invitaciones (#73) y teléfono de un contacto (#74), como la API real.
    if (ruta === '/familiar/invitaciones') return responder(200, datos.invitaciones ?? []);
    const invitacion = ruta.match(/^\/familiar\/invitaciones\/([^/]+)$/);
    if (invitacion && metodo === 'POST') {
      const quien = (datos.invitaciones ?? []).find(i => i.persona_id === invitacion[1]);
      datos.invitaciones = (datos.invitaciones ?? []).filter(i => i.persona_id !== invitacion[1]);
      // Como la API real: ya aceptada, la persona aparece entre las suyas, esperando que ella le dé acceso.
      if (cuerpo.acepta && quien) {
        datos.personas = [...datos.personas, { ...CARMEN_DE_LUCIA, persona_id: quien.persona_id, alias: quien.nombre_pila, nombre_pila: quien.nombre_pila, parentesco: quien.parentesco, estado_vinculo: 'aceptado', orden: null, principal: false, telefono: null }];
      }
      return responder(200, { persona_id: invitacion[1], estado: cuerpo.acepta ? 'aceptado' : 'revocado' });
    }
    const telefono = ruta.match(/^\/personas\/[^/]+\/contactos\/([^/]+)\/telefono$/);
    if (telefono && metodo === 'PUT') {
      if ((datos.conCuenta ?? []).includes(telefono[1])) return responder(409, { detail: { motivo: 'tiene_cuenta' } });
      return responder(200, { familiar_id: telefono[1], cambiado: true });
    }
    if (/^\/personas\/[^/]+\/contactos$/.test(ruta) && metodo === 'POST') {
      if (cuerpo.telefono === '5500000101') return responder(409, { detail: { motivo: 'ya_en_su_lista' } }); // Lucía ya está
      datos.vinculos.push({ familiar_id: 'F-NUEVO', nombre_pila: cuerpo.nombre_pila, parentesco: cuerpo.parentesco, estado: 'invitado', orden: null, alta_por: 'familiar_principal' });
      return responder(201, { familiar_id: 'F-NUEVO', estado: 'invitado' });
    }
    if (/^\/personas\/[^/]+\/ficha$/.test(ruta) && metodo === 'POST') {
      // Como la API real (P20): lo que propone el principal espera la confirmación de la persona.
      const nuevo: RasgoFicha = { id: 100 + datos.ficha.length, campo: cuerpo.campo, valor: cuerpo.valor, origen: 'familiar', estado: 'propuesto', editado_por: usuario, confirmado_en: null };
      datos.ficha.push(nuevo);
      return responder(201, nuevo);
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
      if (!m) return responder(403, { detail: 'x' });
      if (metodo === 'POST') {
        // Como la API real: el principal propone (queda «propuesto» hasta que la persona lo confirma); sin dosis.
        if (/\d\s*(mg|ml|g|gotas?|tabletas?|pastillas?)\b/i.test(cuerpo.nombre)) {
          return responder(422, { detail: { motivo: 'dosis', campos: ['nombre'], mensaje: 'texto del servidor que la app no muestra' } });
        }
        const nuevo = { id: 90 + m.medicamentos.length, nombre: cuerpo.nombre.trim(), hora: cuerpo.hora, activo: false, estado: 'propuesto' as const, propuesto_por: 'Lucía' };
        m.medicamentos.push(nuevo);
        return responder(201, nuevo);
      }
      return responder(200, m);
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
    telefono: '5500000012',
    ...parcial,
  };
}

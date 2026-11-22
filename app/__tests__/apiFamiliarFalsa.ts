/** API falsa del familiar (P08): personas que acompaña, MIS, alertas y «Solicitar apoyo humano». */
import type {
  AlertaVista,
  Continuidad,
  Evolucion,
  LineaBase,
  MedicamentosDeHoy,
  PersonaDeFamiliar,
  Tendencia,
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
  alertas: AlertaVista[];
  pendientes: number[];
  apoyo: 200 | 409;
  fallaMedicamentos?: boolean; // el servidor responde 500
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
    pendientes: [],
    apoyo: 200,
    ...parcial,
  };
  const llamadas: { metodo: string; ruta: string }[] = [];
  const responder = (status: number, cuerpo?: unknown) => ({ ok: status < 300, status, json: async () => cuerpo }) as Response;

  const fetchFalso = jest.fn(async (url: string, opciones?: RequestInit) => {
    const ruta = url.replace(/^https?:\/\/[^/]+/, '');
    const metodo = opciones?.method ?? 'GET';
    llamadas.push({ metodo, ruta });
    if (ruta === '/familiar/personas') return responder(200, datos.personas);
    if (ruta === '/mis/pendientes') return responder(200, { pendientes: datos.pendientes.length, alertas: datos.pendientes });
    if (ruta === '/alertas') return responder(200, { alertas: datos.alertas });
    const mis = ruta.match(/^\/mis\/(tendencia|continuidad|linea-base|evolucion)\/(.+)$/);
    if (mis) {
      const de = datos.mis[mis[2]];
      const clave = { tendencia: 'tendencia', continuidad: 'continuidad', 'linea-base': 'lineaBase', evolucion: 'evolucion' }[mis[1]] as keyof MisDePersona;
      return de ? responder(200, de[clave]) : responder(403, { detail: 'x' });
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

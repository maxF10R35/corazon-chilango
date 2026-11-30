import {
  ErrorApi,
  api,
  type EstadoConsentimiento,
  type ResumenPersona,
  type TipoConsentimiento,
  type VinculoPersona,
} from '../../api/client';
import type { TextosConfirmacion } from '../../components/Dialogo';
import { copy, formatear } from '../../copy/es-MX';
import { fechaLarga } from '../../copy/fechas';

/** Orden de docs/04 §3, punto 3. La ubicación aparece apagada: la app no la usa (docs/02 «Nunca se guarda»). */
export const PERMISOS_EN_ORDEN: readonly TipoConsentimiento[] = [
  'compartir_familiar',
  'medicamentos',
  'ubicacion',
  'escalamiento_coordinacion',
  'aviso_en_crisis',
  'domicilio_emergencia',
];
export const PERMISO_SIN_USO: TipoConsentimiento = 'ubicacion';

export type DatosPersona = {
  resumen: ResumenPersona;
  permisos: Record<TipoConsentimiento, EstadoConsentimiento>;
  /** Familiares autorizados, en orden de jerarquía: los únicos que pueden ser contacto para momentos difíciles. */
  autorizados: VinculoPersona[];
};

export async function cargarDatosPersona(id: string): Promise<DatosPersona> {
  const [resumen, consentimientos, vinculos] = await Promise.all([
    api.persona(id),
    api.consentimientos(id),
    api.vinculos(id),
  ]);
  const permisos = Object.fromEntries(consentimientos.map(c => [c.tipo, c])) as DatosPersona['permisos'];
  const autorizados = vinculos
    .filter(v => v.estado === 'autorizado')
    .sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99));
  return { resumen, permisos, autorizados };
}

/** «Activo hasta…», «Apagado desde…» o «Venció el…». No usa la hora del teléfono: lo decide la API. */
export function estadoDelPermiso(c: EstadoConsentimiento | undefined): string {
  const t = copy.permisos;
  if (!c) return t.apagado;
  if (c.vigente) return c.vence_en ? formatear(t.activoHasta, { fecha: fechaLarga(c.vence_en) }) : t.activo;
  if (c.revocado_en) return formatear(t.apagadoDesde, { fecha: fechaLarga(c.revocado_en) });
  if (c.otorgado_en && c.vence_en) return formatear(t.vencio, { fecha: fechaLarga(c.vence_en) });
  return t.apagado;
}

export type Confirmar = (textos: TextosConfirmacion) => Promise<boolean>;

/**
 * Cambia un permiso con las confirmaciones de docs/01 §7: dejar de compartir pide confirmar; retirar el aviso en
 * crisis lo exige la API (409 `confirmo_consecuencia`) y Cochi explica la consecuencia antes de reenviarlo.
 * Devuelve false si la persona se arrepintió.
 */
export async function cambiarPermiso(
  personaId: string,
  tipo: TipoConsentimiento,
  vigente: boolean,
  vigenteAhora: boolean,
  confirmar: Confirmar,
): Promise<boolean> {
  if (tipo === 'compartir_familiar' && vigenteAhora && !vigente) {
    if (!(await confirmar(copy.permisos.confirmarCompartir))) return false;
  }
  try {
    await api.cambiarConsentimiento(personaId, tipo, vigente);
  } catch (error) {
    if (!(error instanceof ErrorApi) || error.requiere !== 'confirmo_consecuencia') throw error;
    if (!(await confirmar(copy.permisos.confirmarCrisis))) return false;
    await api.cambiarConsentimiento(personaId, tipo, vigente, true);
  }
  return true;
}

export function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorApi && error.estado === 422 && error.campos.length > 0) {
    // #38: decir qué datos revisar, no solo «falta un dato».
    const nombres = error.campos.map(c => copy.campos[c] ?? c);
    return formatear(copy.errores.datosCampos, { campos: nombres.join(', ') });
  }
  // P24 (#73, #74): motivos del alta y del cambio de teléfono de un contacto.
  if (error instanceof ErrorApi && error.motivo && copy.contactos.errores[error.motivo]) return copy.contactos.errores[error.motivo];
  return error instanceof ErrorApi ? error.message : copy.errores.desconocido;
}

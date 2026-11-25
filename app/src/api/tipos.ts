import type { EstadoAlerta } from '../copy/es-MX';

/** Formas de las respuestas de la API que usa la app (ver docs/API.md). La API entrega datos, no frases. */

export type Rol = 'persona_mayor' | 'familiar' | 'coordinacion' | 'demo';

export type Salud = { status: string; app: string; modo: string };

export type UsuarioDemo = { id: string; rol: Rol; etiqueta: string };

/** Panel de demo (P09): reloj simulado y reinicio. */
export type RelojDemo = { ahora: string };
export type AdelantoDemo = { ahora: string; eventos_aplicados: number };
export type ReinicioDemo = { reloj: string; conteos: Record<string, number> };
/** Bitácora del Panel: eventos de alerta, pláticas (solo lo que se guarda) y eventos técnicos. */
export type EventoBitacora = {
  fecha: string;
  alerta_id: number;
  persona_id: string;
  persona_alias: string | null;
  regla: string;
  de_estado: EstadoAlerta | null;
  a_estado: EstadoAlerta;
  actor_id: string;
  actor_tipo: 'sistema' | 'familiar' | 'persona' | 'coordinacion';
  actor_nombre: string | null;
  motivo: string | null;
};
export type SesionBitacora = {
  fecha: string;
  persona_id: string;
  persona_alias: string | null;
  duracion_seg: number;
  consentimiento_aplicado: boolean;
  etiqueta: string;
  confianza: 'baja' | 'media' | 'alta';
  subsenales: string[];
  senal_apertura: string | null;
  senal_cierre: string | null;
  hubo_malestar_fisico: boolean;
  version_clasificador: string;
  experimental: boolean;
  corregida_por_persona: boolean;
  regla_alerta: string;
  alerta_id: number | null;
};
export type TecnicoBitacora = { fecha: string; persona_id: string; persona_alias: string | null; tipo: string; motivo: string | null };
export type Bitacora = { alertas: EventoBitacora[]; sesiones: SesionBitacora[]; tecnicos: TecnicoBitacora[] };
export type EnlaceActivacion = {
  familiar_id: string;
  nombre_pila: string | null;
  parentesco: string | null;
  persona_alias: string | null;
  correo: string;
  token: string;
  enlace: string;
  estado: 'sin_usar' | 'usado' | 'vencido';
};

export type TipoConsentimiento =
  | 'compartir_familiar'
  | 'medicamentos'
  | 'ubicacion'
  | 'escalamiento_coordinacion'
  | 'aviso_en_crisis'
  | 'domicilio_emergencia';

export type EstadoConsentimiento = {
  tipo: TipoConsentimiento;
  vigente: boolean;
  otorgado_en: string | null;
  vence_en: string | null;
  revocado_en: string | null;
};

export type ContactoDificil = { tipo: 'familiar' | 'coordinacion'; id: string; nombre_pila: string | null };

export type EleccionContactoDificil =
  | { tipo: 'familiar'; familiar_id: string }
  | { tipo: 'coordinacion' }
  | { tipo: null };

export type ResumenPersona = {
  id: string;
  nombre: string;
  nombre_pila: string;
  permisos_activos: TipoConsentimiento[];
  proximo_recordatorio: {
    medicamento_id: number;
    medicamento: string;
    hora: string;
    cuando: string;
    es_hoy: boolean;
    confirmada: boolean;
  } | null;
  pausa_hasta: string | null;
  configuracion_pendiente: boolean;
  contacto_dificil: ContactoDificil | null;
  domicilio_emergencia: string | null;
};

export type VinculoPersona = {
  familiar_id: string;
  nombre_pila: string;
  parentesco: string;
  estado: 'invitado' | 'aceptado' | 'solicitud_pendiente' | 'autorizado' | 'revocado';
  orden: number | null;
  alta_por: string;
};

export type CampoFormulario = 'nombre_preferido' | 'trato' | 'temas_que_alegran';

export type RasgoFicha = {
  id: number;
  campo: string;
  valor: string;
  origen: string;
  estado: 'propuesto' | 'editado' | 'confirmado' | 'rechazado';
  editado_por: string | null;
  confirmado_en: string | null;
};

export type ContactoNuevo = {
  nombre_pila: string;
  parentesco: string;
  telefono: string;
  correo: string;
  apodos?: string[];
  /** Si se agrega atendiendo una R5 (D10): la solicitud queda atendida. */
  alerta_r5_id?: number;
};

/** Aviso discreto a la persona fuera de crisis (docs/04 §4): la app arma el texto. */
export type BannerAviso = { regla: string; para: 'familiar' | 'coordinacion'; nombre: string | null };

/** Una alerta como la ve cada rol (GET /alertas, docs/API.md). Lo que el rol no puede ver no viene. */
export type VistaAlerta = {
  id: number;
  persona_id: string;
  persona_alias: string;
  persona_nombre_pila: string;
  regla: 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  nivel: number | null;
  estado: EstadoAlerta;
  abierta: boolean;
  responsable: { tipo: 'familiar' | 'coordinacion'; id: string; nombre: string } | null;
  recibieron: { id: string; nombre: string }[];
  creada_en: string;
  inicio_responsable: string;
  vence_en: string | null;
  segundos_restantes: number | null;
  cerrada_en: string | null;
  cerrada_por: string | null;
  motivo_cierre: string | null;
  acciones_permitidas: string[];
  contacto_solicitado: string | null;
  telefono?: string;
  domicilio_emergencia?: string;
  intentos?: number;
};

/** Perfil de Coordinación (P09): horario de los 7 días (lunes = 1; sin servicio, null) con el reloj simulado. */
export type PerfilCoordinacion = {
  id: string;
  nombre: string;
  horario: { dia: number; desde: string | null; hasta: string | null }[];
  en_horario: boolean;
  abre_en: string | null;
};

/** Para saber si hay una alerta abierta (la persona, el Resumen). */
export type AlertaVista = Pick<VistaAlerta, 'id' | 'persona_id' | 'regla' | 'nivel' | 'estado' | 'abierta'>;

type Actor = { actor_id: string; actor_tipo: 'sistema' | 'familiar' | 'persona' | 'coordinacion'; actor_nombre: string | null };

/** Detalle: además, quién hizo qué y cuándo (sin IDs que mostrar; los motivos internos no se muestran). */
export type DetalleAlerta = VistaAlerta & {
  eventos: (Actor & { fecha: string; de_estado: EstadoAlerta | null; a_estado: EstadoAlerta; motivo: string | null })[];
  acciones: (Actor & { tipo: string; nota: string | null; fecha: string })[];
};

/** Plática con Cochi: el texto del turno va a la API y no se guarda en ningún lado (docs/02 §1). */
export type RespuestaInicio = {
  sesion_id: string;
  saludo: string;
  consentimiento: boolean;
  esperando_confirmacion: boolean;
  frases_sugeridas: string[];
};
export type RespuestaTurno = {
  respuesta: string;
  modo_crisis: boolean;
  nivel_crisis: string;
  banner: BannerAviso | null;
  esperando_confirmacion: boolean;
};
/** Turno por voz (P15): lo de un turno escrito más lo que se entendió, que se muestra en la burbuja de la persona. */
export type RespuestaTurnoVoz = RespuestaTurno & { transcripcion: string };
/** Qué partes del servicio de voz están listas (P15). */
export type EstadoVozServidor = { voz_a_texto: boolean; voz_de_cochi: boolean; voces: string[] };
/** La voz de Cochi lista para sonar: `audio` es una ruta temporal de la API (vence en ⚙ 2 min). */
export type AudioDeCochi = { audio: string; duracion_s: number };
/** Por qué no se pudo usar una grabación (`detail.motivo` de `POST /sesiones/{id}/turno-voz`). */
export type MotivoVoz = 'sin_voz' | 'audio_invalido' | 'audio_largo' | 'voz_no_disponible';
export type RespuestaCierre = { cierre: string; guardada: boolean; modo_crisis: boolean; banner: BannerAviso | null };

/** «Mis señales»: una por plática, sin texto (docs/02 §1). */
export type SenalPlatica = {
  sesion_id: number;
  fecha: string;
  senal: string;
  confianza: 'baja' | 'media' | 'alta';
  mostrar_como: 'senal' | 'inconcluso';
  corregida_por_persona: boolean;
};

export type DecisionVinculo = 'aprobar' | 'rechazar' | 'autorizar' | 'revocar';

/** Lo que el familiar sabe de cada persona que acompaña (GET /familiar/personas). */
export type PersonaDeFamiliar = {
  persona_id: string;
  alias: string;
  nombre_pila: string;
  parentesco: string;
  estado_vinculo: VinculoPersona['estado'];
  orden: number | null;
  principal: boolean;
  aviso: { tipo: 'revocacion' | 'permiso_vencido'; fecha: string } | null;
  telefono: string | null;
};

/** MIS: la API calcula y entrega datos; la app arma las frases (docs/02 §1). */
export type Tendencia = {
  dias: { fecha: string; senal: string | null; mostrar_como: 'senal' | 'inconcluso' | 'sin_platica' }[];
  resumen: { senal: string; dias: number; de: number; confianza: 'baja' | 'media' | 'alta' } | null;
};
export type Continuidad = { dias_con_platica: number; de: number };
export type LineaBase = {
  disponible: boolean;
  cambios: { senal: string; esta_semana: number; habitual: number; cambio: 'mas' | 'menos' }[];
};
export type Evolucion = { ayudo: number; de: number };
export type Pendientes = { pendientes: number; alertas: number[] };
export type MedicamentosDeHoy = {
  medicamentos: { id: number; nombre: string; hora: string; activo: boolean }[];
  hoy: { confirmadas: number; programadas: number };
};

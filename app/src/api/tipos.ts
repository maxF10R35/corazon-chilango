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
  /** P22: solo para la persona y solo de sus familiares autorizados (para llamarles). */
  telefono?: string | null;
};

export type CampoFormulario = 'nombre_preferido' | 'trato' | 'temas_que_alegran';
/** Los 8 campos de la ficha (docs/09 §3); desde P20 se puede agregar cualquiera (#44). */
export type CampoFicha =
  | CampoFormulario
  | 'estilo'
  | 'diccionario_personal'
  | 'temas_sensibles'
  | 'habitual'
  | 'preferencias';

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
  /** P18: si en esta plática Cochi responde con IA o la IA da la señal; la app se lo dice a la persona. */
  ia_cochi?: boolean;
  ia_clasificador?: boolean;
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
/** P24 (#73): una persona que lo agregó como contacto y espera que acepte. */
export type InvitacionFamiliar = { persona_id: string; nombre_pila: string; parentesco: string };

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
  /** P21: el cuidador que registró a la persona espera a que ella entre y lo autorice. */
  esperando?: boolean;
};

/** MIS: la API calcula y entrega datos; la app arma las frases (docs/02 §1). */
export type DiaConSenal = { fecha: string; senal: string | null; mostrar_como: 'senal' | 'inconcluso' | 'sin_platica' };
export type Tendencia = {
  dias: DiaConSenal[];
  resumen: { senal: string; dias: number; de: number; confianza: 'baja' | 'media' | 'alta' } | null;
};
export type Continuidad = { dias_con_platica: number; de: number };
export type LineaBase = {
  disponible: boolean;
  cambios: { senal: string; esta_semana: number; habitual: number; cambio: 'mas' | 'menos' }[];
};
export type Evolucion = { ayudo: number; de: number };
/** P19, panel del familiar: la señal de cada día de 14 o 28 días, y los días con plática por semana. */
export type SenalesPeriodo = { dias: DiaConSenal[] };
export type SemanaDePlatica = { desde: string; hasta: string; dias_con_platica: number; de: number };
export type ContinuidadSemanal = { semanas: SemanaDePlatica[] };
/** P19, «Eventos de {nombre}»: solo valores cerrados, nunca texto de pláticas ni notas. */
export type QuienEvento = { tipo: 'persona' | 'familiar' | 'coordinacion' | 'sistema'; nombre: string | null };
export type EventoPersona =
  | { tipo: 'platica'; fecha: string; senal: string | null; mostrar_como: 'senal' | 'inconcluso' | 'corregida'; confianza?: 'media' | 'alta' }
  | { tipo: 'sin_platica'; fecha: string; dia: string }
  | { tipo: 'alerta'; fecha: string; alerta_id: number; regla: string; nivel: number | null; de_estado: string | null; a_estado: string; quien: QuienEvento }
  | { tipo: 'accion'; fecha: string; alerta_id: number; regla: string; accion: string; quien: QuienEvento }
  | { tipo: 'permiso'; fecha: string; permiso: string; otorgado: boolean }
  | { tipo: 'contacto'; fecha: string; quien: QuienEvento; parentesco: string; estado: 'autorizado' | 'revocado' }
  | { tipo: 'medicamento'; fecha: string; medicamento: string };
export type EventosDePersona = { eventos: EventoPersona[]; con_medicamentos: boolean };
export type Pendientes = { pendientes: number; alertas: number[] };
/** P19: los activos y los propuestos por el familiar principal (que la persona confirma). Sin dosis. */
export type MedicamentoVista = {
  id: number;
  nombre: string;
  hora: string;
  activo: boolean;
  estado: 'activo' | 'propuesto' | 'rechazado' | 'retirado';
  propuesto_por: string | null;
};
export type MedicamentosDeHoy = {
  medicamentos: MedicamentoVista[];
  hoy: { confirmadas: number; programadas: number };
};

/** Administración (P18): solo números y valores cerrados, nunca texto de pláticas ni datos de una persona. */
export type Interruptor = 'cochi_ia' | 'clasificador_ia';
export type InterruptoresAdmin = {
  vigentes: Record<Interruptor, boolean>;
  historial: { clave: Interruptor; valor: boolean; fecha: string; actor_id: string }[];
  aplica: 'siguiente_platica';
};
export type DiaDeUso = {
  dia: string;
  turnos_ia: number;
  turnos_guion: number;
  llamadas: number;
  tokens_entrada: number;
  tokens_salida: number;
  usd: number;
  respaldos: number;
  segundos_promedio: number | null;
  segundos_maximo: number;
};
export type ResumenAdmin = {
  servicios: {
    api: { ok: boolean; modo: string };
    voz: {
      responde: boolean;
      voz_a_texto: boolean;
      voz_de_cochi: boolean;
      voces: string[];
      dispositivo: string | null;
      modelo_voz_a_texto: string | null;
      motor_cochi: string | null;
    };
    ia: {
      clave_configurada: boolean;
      modelo_cochi: string;
      modelo_clasificador: string;
      ultima_respuesta: string | null;
      ultimo_error: { motivo: string; fecha: string } | null;
      tope_alcanzado: boolean;
    };
  };
  interruptores: InterruptoresAdmin;
  usuarios: {
    personas_mayores: number;
    familiares_principales: number;
    demas_contactos: number;
    contactos_sin_autorizar: number;
    coordinacion: number;
  };
  uso: {
    dias: DiaDeUso[];
    modelos: Record<string, { llamadas: number; usd: number; segundos_promedio: number | null; segundos_maximo: number }>;
    respaldos: Record<string, number>;
    seguridad: { posible_crisis: number; marca_crisis: number; crisis_por_ia: number; filtro: number };
    gasto_total_usd: number;
    tope_usd: number;
  };
  parametros: {
    r2_minimo: number;
    r2_ventana_dias: number;
    r3_dias_sin_platica: number;
    pausa_maxima_dias: number;
    tolerancia_horas: Record<string, number>;
    r5_tolerancia_horas: number;
    coordinacion_llama_911_tras_min: number;
    max_menciones_linea_vida: number;
    platica_inactiva_min: number;
    consentimiento_vigencia_dias: number;
    linea_base_dias: number;
    version_clasificador: string;
    ia_modelo_cochi: string;
    ia_modelo_clasificador: string;
    ia_espera_cochi_s: number;
    ia_espera_clasificador_s: number;
    ia_historial_turnos: number;
    ia_tope_usd: number;
  };
};
export type PruebaIA = { ok: boolean; motivo: string | null; modelo: string; segundos?: number };


/** P21 (modo real): lo que devuelve registrarse o entrar. El token se guarda cifrado en el teléfono. */
export type SesionReal = { token: string; usuario: UsuarioDemo };
export type RegistroPersona = { nombre: string; telefono: string; pin: string; aviso_version: string };
export type RegistroCuidador = {
  nombre: string;
  telefono: string;
  correo: string;
  contrasena: string;
  parentesco: string;
  persona: { nombre: string; telefono: string; pin: string };
  aviso_version: string;
};
/** Alta de un contacto; en modo real, con el código de invitación (se muestra una sola vez). */
/** P21: en modo real, el código de invitación; P23: `por_correo` si también salió por correo. */
export type AltaContacto = { familiar_id: string; estado: string; codigo?: string; vence_en_horas?: number; por_correo?: boolean };

/** P24 (pieza 4 del docente, #75): una cifra en null si hay menos de `minimo` alertas. */
export type CifraIndicador = { total: number | null; por_nivel: Record<string, number | null>; por_semana: (number | null)[] };
export type IndicadoresCoordinacion = {
  dias: number;
  minimo: number;
  atendidas_en_plazo: CifraIndicador;
  tiempo_medio_cierre_min: CifraIndicador;
  llegan_a_coordinacion: CifraIndicador;
};

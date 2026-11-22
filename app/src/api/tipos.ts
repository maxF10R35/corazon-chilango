/** Formas de las respuestas de la API que usa la app (ver docs/API.md). La API entrega datos, no frases. */

export type Rol = 'persona_mayor' | 'familiar' | 'coordinacion' | 'demo';

export type Salud = { status: string; app: string; modo: string };

export type UsuarioDemo = { id: string; rol: Rol; etiqueta: string };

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
  proximo_recordatorio: { medicamento: string; hora: string; cuando: string } | null;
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
};

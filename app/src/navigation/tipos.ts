import type { NavigatorScreenParams } from '@react-navigation/native';

import type { Rol } from '../api/client';

/** Pantallas de la pila raíz: la entrada sin usuario, o el área de cada perfil con usuario elegido; encima de
 * cualquiera, el Panel de demo (P09). */
export type RaizParams = {
  Perfil: undefined;
  Servidor: undefined;
  /** P18: el equipo técnico entra con contraseña; no es un usuario de la demo. */
  EntrarAdministracion: undefined;
  Administracion: undefined;
  InicioSesion: { perfil: Exclude<Rol, 'demo'> };
  /** P21 (modo real, docs/04 §3 puntos 1a–1f): registro, entrar y el aviso de privacidad. */
  Bienvenida: undefined;
  RegistroPersona: undefined;
  RegistroCuidador: undefined;
  EntrarCuenta: undefined;
  Invitacion: undefined;
  /** P23 (docs/04 1g): «Olvidé mi PIN», con el código del correo. */
  RecuperarPin: undefined;
  AvisoPrivacidad: undefined;
  Abriendo: undefined;
  PersonaMayor: undefined;
  Familiar: undefined;
  Coordinacion: undefined;
  Panel: undefined;
};

/** Área de la persona mayor: sus pestañas y, encima, Permisos y la configuración con Cochi. */
export type PersonaMayorAreaParams = {
  Pestanas: undefined;
  Conversacion: undefined;
  Permisos: undefined;
  Configuracion: undefined;
  Viaje: undefined;
  Senales: undefined;
  Ficha: undefined;
  Medicamentos: undefined; // P19
};
/** Barra inferior de la persona mayor (P07): Platicar · Mi familia · Ajustes. */
export type PersonaMayorParams = { Platicar: undefined; MiFamilia: undefined; Ajustes: undefined };
/** Área del familiar (P08): sus pestañas y, encima, el detalle de una alerta, la ficha y el alta de contacto. */
export type FamiliarAreaParams = {
  Aviso: undefined;
  /** P23: tocar un aviso push abre la pestaña Alertas. */
  Pestanas: NavigatorScreenParams<FamiliarParams> | undefined;
  DetalleAlerta: { alertaId: number };
  Ficha: undefined;
  AltaContacto: { alertaR5Id?: number; nombre?: string };
  Eventos: undefined; // P19
  ProponerMedicamento: undefined; // P19
};
/** `PanelFamiliar`, no `Panel`: ese nombre es del Panel de demo en la pila raíz y la navegación iría a la pestaña. */
export type FamiliarParams = { Alertas: undefined; PanelFamiliar: undefined; Contactos: undefined; Cuenta: undefined };
export type CoordinacionParams = { Pendientes: undefined; Cuenta: undefined };
/** Área de Coordinación (P09): sus pestañas y, encima, el detalle de una alerta pendiente. */
export type CoordinacionAreaParams = { Pestanas: NavigatorScreenParams<CoordinacionParams> | undefined; DetalleAlerta: { alertaId: number } };

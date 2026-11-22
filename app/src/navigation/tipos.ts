import type { Rol } from '../api/client';

/** Pantallas de la pila raíz: la entrada sin usuario, o el área de cada perfil con usuario elegido. */
export type RaizParams = {
  Perfil: undefined;
  InicioSesion: { perfil: Rol };
  PersonaMayor: undefined;
  Familiar: undefined;
  Coordinacion: undefined;
  Demo: undefined;
};

/** Área de la persona mayor: sus pestañas y, encima, Permisos y la configuración con Cochi. */
export type PersonaMayorAreaParams = { Pestanas: undefined; Permisos: undefined; Configuracion: undefined };
export type PersonaMayorParams = { Inicio: undefined; Ajustes: undefined };
export type FamiliarParams = { Seguimiento: undefined; Cuenta: undefined };
export type CoordinacionParams = { Pendientes: undefined; Cuenta: undefined };

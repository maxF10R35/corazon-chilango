import { createContext, useContext } from 'react';

import type { PersonaDeFamiliar } from '../api/client';

/** La persona que el familiar está viendo, para las pestañas de su área (P08). */
export type PersonaSeguida = {
  persona: PersonaDeFamiliar;
  /** Acompaña a más de una persona: puede cambiar desde Cuenta. */
  varias: boolean;
  cambiar: () => void;
  /** P22 (#54): vuelve a pedir sus personas (p. ej. «Esperando…» → ya la autorizaron). */
  actualizarPersonas: () => Promise<unknown>;
};

export const PersonaSeguidaContext = createContext<PersonaSeguida | null>(null);

export function usePersonaSeguida(): PersonaSeguida {
  const valor = useContext(PersonaSeguidaContext);
  if (!valor) throw new Error('usePersonaSeguida necesita el área del familiar');
  return valor;
}

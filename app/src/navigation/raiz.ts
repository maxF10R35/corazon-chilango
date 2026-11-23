import { createNavigationContainerRef } from '@react-navigation/native';

import type { RaizParams } from './tipos';

/** Referencia a la pila raíz: el encabezado abre el Panel de demo desde cualquier pantalla y cualquier área. */
export const navegacionRaiz = createNavigationContainerRef<RaizParams>();

export function abrirPanel(): void {
  if (navegacionRaiz.isReady()) navegacionRaiz.navigate('Panel');
}

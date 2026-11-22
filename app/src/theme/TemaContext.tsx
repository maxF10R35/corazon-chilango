import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { crearTema, type Escala, type Tema } from './index';

const TemaContext = createContext<Tema>(crearTema({ altoContraste: false, escala: 'personaMayor' }));

export function ProveedorTema({
  altoContraste,
  escala,
  children,
}: {
  altoContraste: boolean;
  escala: Escala;
  children: ReactNode;
}) {
  const tema = useMemo(() => crearTema({ altoContraste, escala }), [altoContraste, escala]);
  return <TemaContext.Provider value={tema}>{children}</TemaContext.Provider>;
}

export function useTema(): Tema {
  return useContext(TemaContext);
}

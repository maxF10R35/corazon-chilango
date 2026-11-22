import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { fijarUsuario, type UsuarioDemo } from '../api/client';
import { ProveedorTema } from '../theme/TemaContext';

type Sesion = {
  usuario: UsuarioDemo | null;
  altoContraste: boolean;
  entrar: (usuario: UsuarioDemo) => void;
  salir: () => void;
  alternarContraste: () => void;
};

const SesionContext = createContext<Sesion | null>(null);

/**
 * Usuario de prueba elegido (autenticación simulada) y preferencia de alto contraste. Vive en memoria: al
 * recargar se vuelve a elegir usuario. La escala de letra grande aplica a la persona mayor y a la entrada.
 */
export function ProveedorSesion({ children, usuarioInicial = null }: { children: ReactNode; usuarioInicial?: UsuarioDemo | null }) {
  const [usuario, setUsuario] = useState<UsuarioDemo | null>(() => {
    fijarUsuario(usuarioInicial?.id ?? null);
    return usuarioInicial;
  });
  const [altoContraste, setAltoContraste] = useState(false);

  const entrar = useCallback((elegido: UsuarioDemo) => {
    fijarUsuario(elegido.id);
    setUsuario(elegido);
  }, []);
  const salir = useCallback(() => {
    fijarUsuario(null);
    setUsuario(null);
  }, []);
  const alternarContraste = useCallback(() => setAltoContraste(actual => !actual), []);

  const valor = useMemo(
    () => ({ usuario, altoContraste, entrar, salir, alternarContraste }),
    [usuario, altoContraste, entrar, salir, alternarContraste],
  );
  const escala = usuario === null || usuario.rol === 'persona_mayor' ? 'personaMayor' : 'general';

  return (
    <SesionContext.Provider value={valor}>
      <ProveedorTema altoContraste={altoContraste} escala={escala}>
        {children}
      </ProveedorTema>
    </SesionContext.Provider>
  );
}

export function useSesion(): Sesion {
  const sesion = useContext(SesionContext);
  if (!sesion) throw new Error('useSesion necesita ProveedorSesion');
  return sesion;
}

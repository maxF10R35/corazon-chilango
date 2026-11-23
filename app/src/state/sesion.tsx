import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { fijarUsuario, type BannerAviso, type UsuarioDemo } from '../api/client';
import { ProveedorTema } from '../theme/TemaContext';

type Sesion = {
  usuario: UsuarioDemo | null;
  /** Cambia en cada entrada o salida: la navegación se arma de nuevo y no queda nada de la persona anterior. */
  generacion: number;
  altoContraste: boolean;
  entrar: (usuario: UsuarioDemo) => void;
  salir: () => void;
  alternarContraste: () => void;
  /** Último aviso a su familia, para el banner discreto de Platicar (solo en memoria). */
  banner: BannerAviso | null;
  mostrarBanner: (banner: BannerAviso | null) => void;
  /** Hubo modo crisis en esta sesión de la app: el botón de crisis se queda en Platicar (guion, cierre_crisis). */
  huboCrisis: boolean;
  marcarCrisis: () => void;
  /** «Silenciar a Cochi»: no lee en voz alta sus respuestas. */
  silencio: boolean;
  alternarSilencio: () => void;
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
  const [banner, mostrarBanner] = useState<BannerAviso | null>(null);
  const [huboCrisis, setHuboCrisis] = useState(false);
  const [silencio, setSilencio] = useState(false);
  const [generacion, setGeneracion] = useState(0);

  /** Entrar (también desde el Panel de demo, sin pasar por la entrada) o salir: lo de una persona no se queda para
   * la siguiente, ni para la misma después de reiniciar los datos. */
  const cambiarA = useCallback((elegido: UsuarioDemo | null) => {
    fijarUsuario(elegido?.id ?? null);
    setUsuario(elegido);
    mostrarBanner(null);
    setHuboCrisis(false);
    setSilencio(false);
    setGeneracion(g => g + 1);
  }, []);
  const entrar = useCallback((elegido: UsuarioDemo) => cambiarA(elegido), [cambiarA]);
  const salir = useCallback(() => cambiarA(null), [cambiarA]);
  const alternarContraste = useCallback(() => setAltoContraste(actual => !actual), []);
  const marcarCrisis = useCallback(() => setHuboCrisis(true), []);
  const alternarSilencio = useCallback(() => setSilencio(actual => !actual), []);

  const valor = useMemo(
    () => ({
      usuario,
      generacion,
      altoContraste,
      entrar,
      salir,
      alternarContraste,
      banner,
      mostrarBanner,
      huboCrisis,
      marcarCrisis,
      silencio,
      alternarSilencio,
    }),
    [usuario, generacion, altoContraste, entrar, salir, alternarContraste, banner, huboCrisis, marcarCrisis, silencio, alternarSilencio],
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

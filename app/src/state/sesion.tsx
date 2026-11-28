import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { alPerderSesion, api, fijarToken, fijarUsuario, type BannerAviso, type SesionReal, type UsuarioDemo } from '../api/client';
import { ProveedorTema } from '../theme/TemaContext';
import { borrarToken, guardarToken, leerToken } from './token';

type Sesion = {
  usuario: UsuarioDemo | null;
  /** Cambia en cada entrada o salida: la navegación se arma de nuevo y no queda nada de la persona anterior. */
  generacion: number;
  altoContraste: boolean;
  /** Demo: entra con un usuario de prueba (autenticación simulada). */
  entrar: (usuario: UsuarioDemo) => void;
  /** P21 (modo real): entra con la sesión que dio la API y guarda el token cifrado en el teléfono. */
  entrarReal: (sesion: SesionReal, avisoAceptado: boolean) => Promise<void>;
  /** P21: falta aceptar la versión vigente del aviso de privacidad (no se ve nada más hasta aceptarlo). */
  avisoPendiente: boolean;
  avisoAceptado: () => void;
  /** P21: al abrir la app en modo real, busca la sesión guardada. Mientras, no se muestra la entrada. */
  restaurando: boolean;
  restaurar: () => Promise<void>;
  /** Demo: cambia de usuario. Modo real: cierra la sesión (en la API y en el teléfono). */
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
 * Quién usa la app y la preferencia de alto contraste. En la demo, un usuario de prueba elegido de una lista, solo en
 * memoria. En modo real (P21, docs/01 §9), la sesión de su cuenta: el token se guarda cifrado en el teléfono y dura
 * hasta «Cerrar sesión». La escala de letra grande aplica a la persona mayor y a la entrada.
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
  const [avisoPendiente, setAvisoPendiente] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  /** Hay una sesión real abierta (modo real): «salir» la cierra en la API. En la demo, solo se cambia de usuario. */
  const sesionReal = useRef(false);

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

  /** Solo en el teléfono: la API ya no reconoce la sesión (o se cerró). */
  const olvidarSesion = useCallback(() => {
    sesionReal.current = false;
    fijarToken(null);
    void borrarToken();
    setAvisoPendiente(false);
    cambiarA(null);
  }, [cambiarA]);

  useEffect(() => {
    alPerderSesion(olvidarSesion);
    return () => alPerderSesion(null);
  }, [olvidarSesion]);

  const entrar = useCallback((elegido: UsuarioDemo) => cambiarA(elegido), [cambiarA]);
  const entrarReal = useCallback(
    async (sesion: SesionReal, aceptado: boolean) => {
      sesionReal.current = true;
      fijarToken(sesion.token);
      await guardarToken(sesion.token);
      setAvisoPendiente(!aceptado);
      cambiarA(sesion.usuario);
    },
    [cambiarA],
  );
  const restaurar = useCallback(async () => {
    const token = await leerToken();
    if (!token) return;
    setRestaurando(true);
    fijarToken(token);
    try {
      const yo = await api.cuentas.yo();
      sesionReal.current = true;
      setAvisoPendiente(!yo.aviso_aceptado);
      cambiarA(yo.usuario);
    } catch {
      fijarToken(null); // 401: ya se borró (alPerderSesion); sin servidor: se intenta al volver a abrir la app
    } finally {
      setRestaurando(false);
    }
  }, [cambiarA]);
  const salir = useCallback(() => {
    if (!sesionReal.current) {
      cambiarA(null);
      return;
    }
    // Modo real: se cierra también en la API; si no contesta, al menos se olvida en el teléfono.
    void api.cuentas
      .salir()
      .catch(() => undefined)
      .finally(olvidarSesion);
  }, [olvidarSesion, cambiarA]);
  const avisoAceptado = useCallback(() => setAvisoPendiente(false), []);
  const alternarContraste = useCallback(() => setAltoContraste(actual => !actual), []);
  const marcarCrisis = useCallback(() => setHuboCrisis(true), []);
  const alternarSilencio = useCallback(() => setSilencio(actual => !actual), []);

  const valor = useMemo(
    () => ({
      usuario,
      generacion,
      altoContraste,
      entrar,
      entrarReal,
      avisoPendiente,
      avisoAceptado,
      restaurando,
      restaurar,
      salir,
      alternarContraste,
      banner,
      mostrarBanner,
      huboCrisis,
      marcarCrisis,
      silencio,
      alternarSilencio,
    }),
    [
      usuario,
      generacion,
      altoContraste,
      entrar,
      entrarReal,
      avisoPendiente,
      avisoAceptado,
      restaurando,
      restaurar,
      salir,
      alternarContraste,
      banner,
      huboCrisis,
      marcarCrisis,
      silencio,
      alternarSilencio,
    ],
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

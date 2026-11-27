import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { ErrorApi, api, type AdelantoDemo } from '../api/client';

export const CONSULTA_MS = 30_000;

type Demo = {
  /** La API está en modo demo: hay hora de demo y Panel. */
  activo: boolean;
  /** Hora del reloj simulado (ISO), o null mientras no se sabe. */
  ahora: string | null;
  adelantar: (horas: number) => Promise<AdelantoDemo>;
  /** null si no hay ninguna alerta con plazo por vencer (409). */
  irAlProximoVencimiento: () => Promise<AdelantoDemo | null>;
  reiniciar: () => Promise<string>;
  /** Vuelve a preguntar a la API si está en modo demo (p. ej. después de cambiar de servidor). */
  reconsultar: () => Promise<void>;
};

const sinDemo = async () => {
  throw new ErrorApi('noExiste', 404);
};
const INACTIVO: Demo = {
  activo: false,
  ahora: null,
  adelantar: sinDemo,
  irAlProximoVencimiento: sinDemo,
  reiniciar: sinDemo,
  reconsultar: async () => undefined,
};

const DemoContext = createContext<Demo>(INACTIVO);

/**
 * Reloj simulado de la demo (P09). Pregunta a /health si la API está en modo demo; si lo está, consulta la hora
 * al empezar y cada 30 s (otra persona puede moverla desde otro equipo). Fuera del modo demo no hace nada visible.
 */
export function ProveedorDemo({ children }: { children: ReactNode }) {
  const [activo, setActivo] = useState(false);
  const [ahora, setAhora] = useState<string | null>(null);
  const activoRef = useRef(false);

  const consultar = useCallback(async () => {
    try {
      if (!activoRef.current) {
        const salud = await api.salud();
        if (salud.modo !== 'demo') return;
        activoRef.current = true;
        setActivo(true);
      }
      setAhora((await api.demo.reloj()).ahora);
    } catch {
      // Sin servidor: se vuelve a intentar en la siguiente consulta.
    }
  }, []);

  useEffect(() => {
    let vigente = true;
    const consultarSiVigente = () => {
      if (vigente) void consultar();
    };
    consultarSiVigente();
    const intervalo = setInterval(consultarSiVigente, CONSULTA_MS);
    return () => {
      vigente = false;
      clearInterval(intervalo);
    };
  }, [consultar]);

  const adelantar = useCallback(async (horas: number) => {
    const resultado = await api.demo.adelantar(horas);
    setAhora(resultado.ahora);
    return resultado;
  }, []);

  const irAlProximoVencimiento = useCallback(async () => {
    try {
      const resultado = await api.demo.proximoVencimiento();
      setAhora(resultado.ahora);
      return resultado;
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 409) return null;
      throw error;
    }
  }, []);

  const reiniciar = useCallback(async () => {
    const { reloj } = await api.demo.reiniciar();
    setAhora(reloj);
    return reloj;
  }, []);

  const valor = useMemo(
    () =>
      activo
        ? { activo, ahora, adelantar, irAlProximoVencimiento, reiniciar, reconsultar: consultar }
        : { ...INACTIVO, reconsultar: consultar },
    [activo, ahora, adelantar, irAlProximoVencimiento, reiniciar, consultar],
  );
  return <DemoContext.Provider value={valor}>{children}</DemoContext.Provider>;
}

export function useDemo(): Demo {
  return useContext(DemoContext);
}

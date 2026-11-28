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

/** P21: lo que dice /health. `null` mientras no se sabe (sin servidor o todavía no contesta). */
export type Modo = 'demo' | 'real' | 'otro' | null;

type Demo = {
  /** Modo de la API: con `real` hay cuentas propias y no hay demo (docs/01 §9). */
  modo: Modo;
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
  modo: null,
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
export function ProveedorDemo({ children, modoInicial = null }: { children: ReactNode; modoInicial?: Modo }) {
  const [modo, setModo] = useState<Modo>(modoInicial);
  const [ahora, setAhora] = useState<string | null>(null);
  const modoRef = useRef<Modo>(modoInicial);
  const activo = modo === 'demo';

  /** `deNuevo`: vuelve a preguntar el modo (otro servidor). Si no, solo lo pregunta mientras no se sabe. */
  const consultar = useCallback(async (deNuevo = false) => {
    try {
      if (deNuevo || modoRef.current === null) {
        const salud = await api.salud();
        const nuevo: Modo = salud.modo === 'demo' || salud.modo === 'real' ? salud.modo : 'otro';
        modoRef.current = nuevo;
        setModo(nuevo);
      }
      if (modoRef.current === 'demo') setAhora((await api.demo.reloj()).ahora);
    } catch {
      // Sin servidor: se vuelve a intentar en la siguiente consulta.
    }
  }, []);
  const reconsultar = useCallback(() => consultar(true), [consultar]);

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
        ? { modo, activo, ahora, adelantar, irAlProximoVencimiento, reiniciar, reconsultar }
        : { ...INACTIVO, modo, reconsultar },
    [modo, activo, ahora, adelantar, irAlProximoVencimiento, reiniciar, reconsultar],
  );
  return <DemoContext.Provider value={valor}>{children}</DemoContext.Provider>;
}

export function useDemo(): Demo {
  return useContext(DemoContext);
}

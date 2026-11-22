import { useCallback, useEffect, useRef, useState } from 'react';

import { ErrorApi } from '../api/client';

export type Carga<T> =
  | { estado: 'cargando' }
  | { estado: 'ok'; datos: T }
  | { estado: 'error'; error: ErrorApi };

/**
 * Carga datos de la API al montar la pantalla e ignora respuestas tardías.
 * `recargar()` vuelve a intentarlo mostrando «Cargando…»; `actualizar()` refresca sin quitar lo que se ve
 * (después de guardar un cambio).
 */
export function useCarga<T>(pedir: () => Promise<T>, dependencias: readonly unknown[] = []) {
  const [carga, setCarga] = useState<Carga<T>>({ estado: 'cargando' });
  const turno = useRef(0);

  const pedirMemo = useCallback(pedir, dependencias);

  const cargar = useCallback(
    async (silencioso: boolean) => {
      const mio = ++turno.current;
      if (!silencioso) setCarga({ estado: 'cargando' });
      try {
        const datos = await pedirMemo();
        if (mio === turno.current) setCarga({ estado: 'ok', datos });
      } catch (error) {
        if (mio === turno.current) {
          setCarga({ estado: 'error', error: error instanceof ErrorApi ? error : new ErrorApi('desconocido') });
        }
      }
    },
    [pedirMemo],
  );

  useEffect(() => {
    void cargar(false);
    return () => {
      turno.current++;
    };
  }, [cargar]);

  const recargar = useCallback(() => void cargar(false), [cargar]);
  const actualizar = useCallback(() => cargar(true), [cargar]);
  return { carga, recargar, actualizar };
}

import { useCallback, useEffect, useRef, useState } from 'react';

import { ErrorApi } from '../api/client';

export type Carga<T> =
  | { estado: 'cargando' }
  | { estado: 'ok'; datos: T }
  | { estado: 'error'; error: ErrorApi };

/** Carga datos de la API al montar la pantalla y permite volver a intentarlo. Ignora respuestas tardías. */
export function useCarga<T>(pedir: () => Promise<T>, dependencias: readonly unknown[] = []) {
  const [carga, setCarga] = useState<Carga<T>>({ estado: 'cargando' });
  const turno = useRef(0);

  const pedirMemo = useCallback(pedir, dependencias);

  const recargar = useCallback(async () => {
    const mio = ++turno.current;
    setCarga({ estado: 'cargando' });
    try {
      const datos = await pedirMemo();
      if (mio === turno.current) setCarga({ estado: 'ok', datos });
    } catch (error) {
      if (mio === turno.current) {
        setCarga({ estado: 'error', error: error instanceof ErrorApi ? error : new ErrorApi('desconocido') });
      }
    }
  }, [pedirMemo]);

  useEffect(() => {
    void recargar();
    return () => {
      turno.current++;
    };
  }, [recargar]);

  return { carga, recargar };
}

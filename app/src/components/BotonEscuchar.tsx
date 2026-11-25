import { useEffect, useRef, useState } from 'react';

import { copy, formatear } from '../copy/es-MX';
import { callar, hablar, useEstadoDeVoz } from '../voz/voz';
import { BotonGrande } from './BotonGrande';

export { OPCIONES_VOZ } from '../voz/voz';

/**
 * Lee un texto en voz alta con la voz de Cochi (`voz.ts`): la de nuestro servicio de voz o, de respaldo, una del
 * propio teléfono o computadora. Si no hay ninguna, no aparece (ver AvisoSinVoz). En el navegador la primera
 * lectura necesita un toque de la persona.
 */
export function BotonEscuchar({ texto, tema }: { texto: string; tema: string }) {
  const estadoVoz = useEstadoDeVoz();
  const [hablando, setHablando] = useState(false);
  const hablandoRef = useRef(false);

  useEffect(
    () => () => {
      if (hablandoRef.current) callar();
    },
    [],
  );

  const terminar = () => {
    hablandoRef.current = false;
    setHablando(false);
  };

  const alternar = () => {
    if (hablando) {
      callar();
      terminar();
      return;
    }
    hablandoRef.current = true;
    setHablando(true);
    hablar(texto, terminar);
  };

  if (estadoVoz === 'sin_voz') return null;
  return (
    <BotonGrande
      variante="secundario"
      icono={hablando ? 'stop-circle-outline' : 'volume-high'}
      texto={hablando ? copy.escuchar.detener : copy.escuchar.boton}
      etiqueta={hablando ? copy.escuchar.etiquetaDetener : formatear(copy.escuchar.etiqueta, { tema })}
      onPress={alternar}
    />
  );
}

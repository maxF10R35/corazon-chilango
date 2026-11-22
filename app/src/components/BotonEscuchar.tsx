import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';

import { copy, formatear } from '../copy/es-MX';
import { BotonGrande } from './BotonGrande';

export const OPCIONES_VOZ: Speech.SpeechOptions = { language: 'es-MX', rate: 0.9 };

/**
 * Lee un texto en voz alta con la voz del propio teléfono o navegador (expo-speech): el audio no sale del
 * aparato. En el navegador la primera lectura necesita un toque de la persona.
 */
export function BotonEscuchar({ texto, tema }: { texto: string; tema: string }) {
  const [hablando, setHablando] = useState(false);
  const hablandoRef = useRef(false);

  useEffect(
    () => () => {
      if (hablandoRef.current) void Speech.stop();
    },
    [],
  );

  const terminar = () => {
    hablandoRef.current = false;
    setHablando(false);
  };

  const alternar = () => {
    if (hablando) {
      void Speech.stop();
      terminar();
      return;
    }
    hablandoRef.current = true;
    setHablando(true);
    Speech.speak(texto, { ...OPCIONES_VOZ, onDone: terminar, onStopped: terminar, onError: terminar });
  };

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

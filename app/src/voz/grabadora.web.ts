/**
 * Grabadora del navegador: la de expo-audio (MediaRecorder). El audio (webm u ogg con Opus, o mp4 en Safari) queda
 * en memoria como un Blob; la dirección `blob:` que crea expo-audio se libera en cuanto se lee. El volumen para el
 * silencio sale de su medidor (`metering`, en dBFS), que se consulta cada 100 ms sin volver a dibujar la pantalla.
 */
import { RecordingPresets, useAudioRecorder, type RecordingOptions } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { AlTerminar, Grabadora } from './grabacion';
import { crearDetectorDeSilencio } from './silencio';

const OPCIONES: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  isMeteringEnabled: true,
  web: { mimeType: 'audio/webm', bitsPerSecond: 64_000 }, // voz: no hace falta más
};
const CADA_MS = 100;

function hayMicrofono(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
}

export function useGrabadora(alTerminar: AlTerminar): Grabadora {
  const grabadora = useAudioRecorder(OPCIONES);
  const [grabando, setGrabando] = useState(false);
  const grabandoRef = useRef(false);
  const vigilancia = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const alTerminarRef = useRef(alTerminar);
  alTerminarRef.current = alTerminar;

  const cerrar = useCallback(
    async (entregar: boolean) => {
      if (!grabandoRef.current) return;
      grabandoRef.current = false;
      setGrabando(false);
      clearInterval(vigilancia.current);
      try {
        await grabadora.stop();
      } catch {
        if (entregar) alTerminarRef.current(null);
        return;
      }
      const direccion = grabadora.uri;
      if (!direccion) {
        if (entregar) alTerminarRef.current(null);
        return;
      }
      try {
        if (!entregar) return;
        const audio = await (await fetch(direccion)).blob();
        alTerminarRef.current(audio.size > 0 ? { cuerpo: audio, tipo: audio.type || 'audio/webm' } : null);
      } catch {
        alTerminarRef.current(null);
      } finally {
        URL.revokeObjectURL(direccion);
      }
    },
    [grabadora],
  );
  const cerrarRef = useRef(cerrar);
  cerrarRef.current = cerrar;

  const empezar = useCallback(async () => {
    if (grabandoRef.current) return;
    await grabadora.prepareToRecordAsync();
    grabadora.record();
    grabandoRef.current = true;
    setGrabando(true);
    const detector = crearDetectorDeSilencio();
    vigilancia.current = setInterval(() => {
      const estado = grabadora.getStatus();
      if (detector(estado.metering, estado.durationMillis) === 'detener') void cerrarRef.current(true);
    }, CADA_MS);
  }, [grabadora]);

  useEffect(() => () => void cerrarRef.current(false), []);

  return {
    disponible: hayMicrofono(),
    grabando,
    empezar,
    terminar: useCallback(() => void cerrar(true), [cerrar]),
    cancelar: useCallback(() => void cerrar(false), [cerrar]),
  };
}

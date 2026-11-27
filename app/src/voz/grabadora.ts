/**
 * Grabadora del teléfono (Android, iOS): `AudioStream` de expo-audio entrega pedazos de PCM de 16 kHz en memoria;
 * aquí se mide el volumen de cada pedazo para el silencio y al terminar se arma un WAV (`wav.ts`). A diferencia de
 * la grabadora de archivos de expo-audio, no escribe nada en la caché del teléfono (CLAUDE.md, regla 1).
 */
import { setAudioModeAsync, useAudioStream } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import type { AlTerminar, Grabadora } from './grabacion';
import { AJUSTES_GRABACION, crearDetectorDeSilencio, type DetectorDeSilencio } from './silencio';
import { armarWav, nivelDb } from './wav';

const TASA = 16_000; // la que usa Whisper: menos datos que mandar
// Solo iOS necesita cambiar la sesión de audio para grabar. En Android, setAudioModeAsync cambia el modo de audio
// del teléfono y fuerza el altavoz con una función obsoleta; en la prueba del APK (P17, Android 16) la voz de Cochi
// dejó de oírse después de usar el micrófono. AudioRecord no lo necesita.
const CAMBIA_SESION_DE_AUDIO = Platform.OS === 'ios';

export function useGrabadora(alTerminar: AlTerminar): Grabadora {
  const [grabando, setGrabando] = useState(false);
  const grabandoRef = useRef(false);
  const pedazos = useRef<ArrayBuffer[]>([]);
  const formato = useRef({ tasa: TASA, canales: 1 });
  const detector = useRef<DetectorDeSilencio | null>(null);
  const limite = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const alTerminarRef = useRef(alTerminar);
  alTerminarRef.current = alTerminar;
  const cerrarRef = useRef<(entregar: boolean) => void>(() => undefined);

  const { stream } = useAudioStream({
    sampleRate: TASA,
    channels: 1,
    encoding: 'int16',
    onBuffer: pedazo => {
      if (!grabandoRef.current) return;
      pedazos.current.push(pedazo.data.slice(0));
      formato.current = { tasa: pedazo.sampleRate, canales: pedazo.channels };
      if (detector.current?.(nivelDb(pedazo.data), pedazo.timestamp * 1000) === 'detener') cerrarRef.current(true);
    },
  });

  const cerrar = useCallback(
    (entregar: boolean) => {
      if (!grabandoRef.current) return;
      grabandoRef.current = false;
      setGrabando(false);
      clearTimeout(limite.current);
      try {
        stream.stop();
      } catch {
        // ya estaba cerrado
      }
      if (CAMBIA_SESION_DE_AUDIO) void setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      const capturado = pedazos.current;
      pedazos.current = [];
      if (!entregar) return;
      const { tasa, canales } = formato.current;
      alTerminarRef.current(capturado.length > 0 ? { cuerpo: armarWav(capturado, tasa, canales), tipo: 'audio/wav' } : null);
    },
    [stream],
  );
  cerrarRef.current = cerrar;

  const empezar = useCallback(async () => {
    if (grabandoRef.current) return;
    pedazos.current = [];
    detector.current = crearDetectorDeSilencio();
    if (CAMBIA_SESION_DE_AUDIO) await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    grabandoRef.current = true; // antes de start(): los primeros pedazos llegan enseguida
    try {
      await stream.start();
    } catch (error) {
      grabandoRef.current = false;
      throw error;
    }
    setGrabando(true);
    // Por si dejan de llegar pedazos: el máximo se cumple igual.
    limite.current = setTimeout(() => cerrarRef.current(true), AJUSTES_GRABACION.maximoMs + 500);
  }, [stream]);

  useEffect(() => () => cerrarRef.current(false), []);

  return {
    disponible: true,
    grabando,
    empezar,
    terminar: useCallback(() => cerrar(true), [cerrar]),
    cancelar: useCallback(() => cerrar(false), [cerrar]),
  };
}

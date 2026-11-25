/**
 * expo-audio simulado (jest.setup.ts): un micrófono que la prueba controla. `decir` y `callarse` mandan pedazos de
 * PCM de 100 ms como los de AudioStream, con su marca de tiempo; así se prueba el silencio sin esperar de verdad.
 */
type Pedazo = { data: ArrayBuffer; sampleRate: number; channels: number; timestamp: number };
type OpcionesStream = { sampleRate?: number; channels?: number; onBuffer?: (pedazo: Pedazo) => void };

const TASA = 16_000;
const PEDAZO_MS = 100;

export const microfono = {
  permiso: { granted: false, canAskAgain: true },
  concedeAlPedir: true,
  fallaAlAbrir: false,
  abierto: false,
  ms: 0,
  opciones: null as OpcionesStream | null,
  reiniciar() {
    Object.assign(microfono, { permiso: { granted: false, canAskAgain: true }, concedeAlPedir: true, fallaAlAbrir: false, abierto: false, ms: 0 });
  },
  /** Manda `ms` de audio con la amplitud dada (0 a 1) mientras el micrófono esté abierto. */
  emitir(ms: number, amplitud: number) {
    for (let hecho = 0; hecho < ms && microfono.abierto; hecho += PEDAZO_MS) {
      const muestras = new Int16Array((TASA * PEDAZO_MS) / 1000).map((_, i) => (i % 2 ? 1 : -1) * Math.round(amplitud * 32767));
      microfono.ms += PEDAZO_MS;
      microfono.opciones?.onBuffer?.({ data: muestras.buffer, sampleRate: TASA, channels: 1, timestamp: microfono.ms / 1000 });
    }
  },
  decir: (ms: number) => microfono.emitir(ms, 0.2),
  callarse: (ms: number) => microfono.emitir(ms, 0.0005),
};

const stream = {
  start: jest.fn(async () => {
    if (microfono.fallaAlAbrir) throw new Error('micrófono ocupado');
    microfono.abierto = true;
    microfono.ms = 0;
  }),
  stop: jest.fn(() => {
    microfono.abierto = false;
  }),
};

export function useAudioStream(opciones: OpcionesStream = {}) {
  microfono.opciones = opciones;
  return { stream, isStreaming: microfono.abierto };
}

export const getRecordingPermissionsAsync = jest.fn(async () => ({ ...microfono.permiso }));
export const requestRecordingPermissionsAsync = jest.fn(async () => {
  microfono.permiso = { granted: microfono.concedeAlPedir, canAskAgain: microfono.concedeAlPedir };
  return { ...microfono.permiso };
});
export const setAudioModeAsync = jest.fn(async () => undefined);
export const RecordingPresets = { HIGH_QUALITY: {} };
export const useAudioRecorder = () => {
  throw new Error('La grabadora del navegador no se usa en jest (las pruebas corren como teléfono).');
};

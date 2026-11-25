/**
 * Cuándo termina una grabación (P15, decisión del equipo del 24/11): al tocar el botón, tras ⚙ 4.5 s de silencio o
 * al llegar a ⚙ 60 s. Este módulo decide el silencio y el máximo a partir del volumen (dBFS) que mide la grabadora.
 *
 * El umbral se adapta al ruido del lugar: cuenta como voz lo que pasa ⚙ 12 dB sobre el nivel más bajo que se ha
 * oído, sin bajar de ⚙ −45 dBFS (una casa en silencio) ni subir de ⚙ −30 dBFS (para que un cuarto ruidoso, o el
 * control automático de volumen del navegador, no se tome todo como silencio).
 */

export const AJUSTES_GRABACION = {
  silencioMs: 4500,
  maximoMs: 60_000,
  umbralMinimoDb: -45,
  umbralMaximoDb: -30,
  margenDb: 12,
} as const;

export type AjustesGrabacion = { [K in keyof typeof AJUSTES_GRABACION]: number };
export type Decision = 'seguir' | 'detener';
/** Se llama con cada medición: el volumen (si la grabadora lo da) y los milisegundos desde que empezó. */
export type DetectorDeSilencio = (nivelDb: number | undefined, ms: number) => Decision;

const PISO_MINIMO_DB = -100; // −160 es «sin señal»: no debe arrastrar el umbral

export function crearDetectorDeSilencio(ajustes: AjustesGrabacion = AJUSTES_GRABACION): DetectorDeSilencio {
  let piso: number | null = null;
  let ultimaVoz = 0;
  return (nivelDb, ms) => {
    if (ms >= ajustes.maximoMs) return 'detener';
    if (nivelDb === undefined || !Number.isFinite(nivelDb)) return 'seguir'; // sin volumen: solo el botón y el máximo
    const nivel = Math.max(nivelDb, PISO_MINIMO_DB);
    piso = piso === null ? nivel : Math.min(piso, nivel);
    const umbral = Math.min(Math.max(piso + ajustes.margenDb, ajustes.umbralMinimoDb), ajustes.umbralMaximoDb);
    if (nivel >= umbral) ultimaVoz = ms;
    return ms - ultimaVoz >= ajustes.silencioMs ? 'detener' : 'seguir';
  };
}

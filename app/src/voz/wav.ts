/**
 * Audio en memoria (CLAUDE.md, regla 1): en el teléfono la grabadora entrega pedazos de PCM de 16 bits y aquí se
 * arma un WAV sin escribir ningún archivo. 16 kHz mono son 32 KB por segundo: un minuto cabe en 2 MB.
 */

/** Volumen de un pedazo de PCM de 16 bits en dBFS (0 es el máximo; −160, sin señal). */
export function nivelDb(pcm: ArrayBuffer): number {
  const muestras = new Int16Array(pcm, 0, Math.floor(pcm.byteLength / 2));
  if (muestras.length === 0) return -160;
  let suma = 0;
  for (const m of muestras) suma += (m / 32768) ** 2;
  const rms = Math.sqrt(suma / muestras.length);
  return rms === 0 ? -160 : 20 * Math.log10(rms);
}

/** Une los pedazos de PCM de 16 bits (little-endian) en un WAV. */
export function armarWav(pedazos: readonly ArrayBuffer[], tasa: number, canales: number): ArrayBuffer {
  const datos = pedazos.reduce((total, p) => total + p.byteLength, 0);
  const wav = new ArrayBuffer(44 + datos);
  const v = new DataView(wav);
  const texto = (posicion: number, s: string) => [...s].forEach((c, i) => v.setUint8(posicion + i, c.charCodeAt(0)));
  texto(0, 'RIFF');
  v.setUint32(4, 36 + datos, true);
  texto(8, 'WAVE');
  texto(12, 'fmt ');
  v.setUint32(16, 16, true); // tamaño del bloque fmt
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, canales, true);
  v.setUint32(24, tasa, true);
  v.setUint32(28, tasa * canales * 2, true); // bytes por segundo
  v.setUint16(32, canales * 2, true); // bytes por muestra
  v.setUint16(34, 16, true); // bits por muestra
  texto(36, 'data');
  v.setUint32(40, datos, true);
  const salida = new Uint8Array(wav);
  let posicion = 44;
  for (const p of pedazos) {
    salida.set(new Uint8Array(p), posicion);
    posicion += p.byteLength;
  }
  return wav;
}

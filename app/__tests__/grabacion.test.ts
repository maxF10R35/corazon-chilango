import { partirEnOraciones } from '../src/voz/oraciones';
import { AJUSTES_GRABACION, crearDetectorDeSilencio } from '../src/voz/silencio';
import { armarWav, nivelDb } from '../src/voz/wav';

/** Alimenta el detector cada 100 ms con el nivel que diga `nivel(ms)`; devuelve cuándo pidió detener. */
function correr(nivel: (ms: number) => number | undefined, hasta = 70_000): number | null {
  const detector = crearDetectorDeSilencio();
  for (let ms = 0; ms <= hasta; ms += 100) if (detector(nivel(ms), ms) === 'detener') return ms;
  return null;
}

const VOZ = -20;
const CASA_EN_SILENCIO = -60;

describe('cuándo termina la grabación (⚙ 4.5 s de silencio, ⚙ 60 s de máximo)', () => {
  test('mientras la persona habla, sigue grabando; termina 4.5 s después de que se calla', () => {
    // Habla 6 s (con pausas cortas entre palabras) y luego se calla.
    const nivel = (ms: number) => (ms < 6000 ? (ms % 700 < 500 ? VOZ : CASA_EN_SILENCIO) : CASA_EN_SILENCIO);
    const fin = correr(nivel)!;
    expect(fin).toBeGreaterThanOrEqual(6000 + AJUSTES_GRABACION.silencioMs - 700);
    expect(fin).toBeLessThanOrEqual(6000 + AJUSTES_GRABACION.silencioMs);
  });

  test('una pausa de 3 s para pensar no corta la grabación', () => {
    const nivel = (ms: number) => (ms < 2000 || (ms >= 5000 && ms < 8000) ? VOZ : CASA_EN_SILENCIO);
    expect(correr(nivel)).toBe(8000 - 100 + AJUSTES_GRABACION.silencioMs);
  });

  test('si no dice nada, termina a los 4.5 s', () => {
    expect(correr(() => CASA_EN_SILENCIO)).toBe(AJUSTES_GRABACION.silencioMs);
  });

  test('si habla sin parar, termina al llegar a 60 s', () => {
    expect(correr(() => VOZ)).toBe(AJUSTES_GRABACION.maximoMs);
  });

  test('sin medición de volumen, solo el botón o el máximo la terminan', () => {
    expect(correr(() => undefined)).toBe(AJUSTES_GRABACION.maximoMs);
  });

  test('en un lugar ruidoso, el ruido parejo cuenta como silencio y la voz por encima, como voz', () => {
    const RUIDO = -38; // p. ej. la tele, o el navegador subiendo el volumen solo
    const nivel = (ms: number) => (ms < 3000 ? (ms % 400 < 200 ? -18 : RUIDO) : RUIDO);
    const fin = correr(nivel)!;
    expect(fin).toBeGreaterThan(3000);
    expect(fin).toBeLessThanOrEqual(3000 + AJUSTES_GRABACION.silencioMs);
  });

  test('«sin señal» (−160 dB) al abrir el micrófono no vuelve sordo al detector', () => {
    const nivel = (ms: number) => (ms === 0 ? -160 : ms < 2000 ? VOZ : CASA_EN_SILENCIO);
    expect(correr(nivel)).toBe(1900 + AJUSTES_GRABACION.silencioMs);
  });
});

describe('audio en memoria', () => {
  const pcm = (muestras: number[]) => new Int16Array(muestras).buffer;

  test('el volumen de un pedazo de PCM en dBFS', () => {
    expect(nivelDb(pcm([0, 0, 0]))).toBe(-160);
    expect(nivelDb(pcm([32767, -32768]))).toBeCloseTo(0, 1);
    expect(nivelDb(pcm([3277, -3277]))).toBeCloseTo(-20, 0);
    expect(nivelDb(new ArrayBuffer(0))).toBe(-160);
  });

  test('arma un WAV de 16 bits con los pedazos en orden', () => {
    const wav = armarWav([pcm([1, 2]), pcm([3])], 16000, 1);
    const v = new DataView(wav);
    const texto = (desde: number) => String.fromCharCode(...new Uint8Array(wav, desde, 4));
    expect([texto(0), texto(8), texto(12), texto(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
    expect(wav.byteLength).toBe(44 + 6);
    expect(v.getUint32(4, true)).toBe(36 + 6);
    expect(v.getUint16(22, true)).toBe(1); // mono
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getUint32(28, true)).toBe(32000);
    expect(v.getUint32(40, true)).toBe(6);
    expect([...new Int16Array(wav, 44)]).toEqual([1, 2, 3]);
  });
});

describe('la voz de Cochi por oraciones (P16, #34)', () => {
  test('parte en oraciones y junta las muy cortas con la siguiente', () => {
    expect(partirEnOraciones('¡Hola, Carmen! ¿Cómo amaneció?')).toEqual(['¡Hola, Carmen! ¿Cómo amaneció?']);
    expect(
      partirEnOraciones('Qué bonito que fue al mercado esta mañana. Las margaritas le van a alegrar la casa. ¿Cuántas plantas tiene?'),
    ).toEqual(['Qué bonito que fue al mercado esta mañana.', 'Las margaritas le van a alegrar la casa.', '¿Cuántas plantas tiene?']);
  });

  test('no parte números ni dos puntos, y lo que queda sin punto también cuenta', () => {
    expect(partirEnOraciones('La Línea de la Vida atiende las 24 horas: 800 911 2000. Abajo tiene un botón grande para llamar'))
      .toEqual(['La Línea de la Vida atiende las 24 horas: 800 911 2000.', 'Abajo tiene un botón grande para llamar']);
    expect(partirEnOraciones('   ')).toEqual([]);
    expect(partirEnOraciones('Listo… ya quedó. Gracias por avisarme, se lo agradezco mucho.')).toEqual([
      'Listo… ya quedó. Gracias por avisarme, se lo agradezco mucho.',
    ]);
  });
});

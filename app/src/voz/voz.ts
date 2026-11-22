/**
 * Voz de Cochi con el texto a voz del propio teléfono o navegador (expo-speech): el audio no sale del aparato.
 * Prefiere una voz de México; si no hay, otra en español; si no, la del sistema con idioma es-MX.
 * En el navegador no se puede hablar antes del primer toque de la persona.
 */
import * as Speech from 'expo-speech';

export const OPCIONES_VOZ: Speech.SpeechOptions = { language: 'es-MX', rate: 0.9 };

type Voz = Pick<Speech.Voice, 'identifier' | 'language'>;

/** La mejor voz disponible: es-MX, luego es-US, luego cualquier español. */
export function elegirVozDe(voces: readonly Voz[]): string | undefined {
  const idioma = (v: Voz) => v.language.replace('_', '-').toLowerCase();
  const preferida =
    voces.find(v => idioma(v) === 'es-mx') ?? voces.find(v => idioma(v) === 'es-us') ?? voces.find(v => idioma(v).startsWith('es'));
  return preferida?.identifier;
}

let voz: string | undefined;
let preparada: Promise<void> | null = null;

/** Busca la voz una sola vez (al abrir la app); si falla, se queda la del sistema. */
export function prepararVoz(): Promise<void> {
  preparada ??= Speech.getAvailableVoicesAsync()
    .then(voces => {
      voz = elegirVozDe(voces);
    })
    .catch(() => undefined);
  return preparada;
}

export function hablar(texto: string, alTerminar?: () => void): void {
  void Speech.stop();
  Speech.speak(texto, {
    ...OPCIONES_VOZ,
    voice: voz,
    onDone: alTerminar,
    onStopped: alTerminar,
    onError: alTerminar,
  });
}

export function callar(): void {
  void Speech.stop();
}

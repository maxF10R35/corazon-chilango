/**
 * Voz de Cochi con el texto a voz del propio teléfono o computadora (expo-speech). Solo se usan voces del aparato
 * (auditoría de privacidad de P10): en el navegador, las voces «de red» (`localService: false`, como las de Google
 * en Chrome) mandan el texto a un servidor externo, y el texto lleva nombres («¡Buenos días, Carmen!»); en Android,
 * las que terminan en «network». Si no hay una voz en español en el aparato, Cochi no lee en voz alta y la app lo
 * dice (`estadoDeVoz`). Prefiere una voz de México; si no, de Estados Unidos; si no, otra en español.
 * En el navegador no se puede hablar antes del primer toque de la persona.
 */
import * as Speech from 'expo-speech';
import { useSyncExternalStore } from 'react';

export const OPCIONES_VOZ: Speech.SpeechOptions = { language: 'es-MX', rate: 0.9 };

type Voz = Pick<Speech.Voice, 'identifier' | 'language'> & { localService?: boolean };
export type EstadoVoz = 'pendiente' | 'con_voz' | 'sin_voz';

/** La voz funciona sin internet: el texto no sale del aparato. */
export function esDelAparato(v: Voz): boolean {
  return v.localService !== false && !/network/i.test(v.identifier);
}

/** La mejor voz del aparato: es-MX, luego es-US, luego cualquier español. */
export function elegirVozDe(voces: readonly Voz[]): string | undefined {
  const locales = voces.filter(esDelAparato);
  const idioma = (v: Voz) => v.language.replace('_', '-').toLowerCase();
  const preferida =
    locales.find(v => idioma(v) === 'es-mx') ??
    locales.find(v => idioma(v) === 'es-us') ??
    locales.find(v => idioma(v).startsWith('es'));
  return preferida?.identifier;
}

let voz: string | undefined;
let estado: EstadoVoz = 'pendiente';
let preparada: Promise<void> | null = null;
const oyentes = new Set<() => void>();

function fijarEstado(nuevo: EstadoVoz): void {
  estado = nuevo;
  oyentes.forEach(avisar => avisar());
}

/** Busca la voz una sola vez (al abrir la app o al primer uso). Si falla o no hay, no se habla. */
export function prepararVoz(): Promise<void> {
  preparada ??= Speech.getAvailableVoicesAsync()
    .then(voces => {
      voz = elegirVozDe(voces);
    })
    .catch(() => {
      voz = undefined;
    })
    .finally(() => fijarEstado(voz ? 'con_voz' : 'sin_voz'));
  return preparada;
}

export function estadoDeVoz(): EstadoVoz {
  return estado;
}

/** Para la interfaz: si hay voz en español en el aparato (mientras se busca, «pendiente»). */
export function useEstadoDeVoz(): EstadoVoz {
  return useSyncExternalStore(
    avisar => {
      oyentes.add(avisar);
      return () => oyentes.delete(avisar);
    },
    estadoDeVoz,
    estadoDeVoz,
  );
}

function decir(texto: string, alTerminar?: () => void): void {
  if (!voz) {
    alTerminar?.(); // sin voz del aparato no se usa ninguna otra: el texto sigue en pantalla
    return;
  }
  Speech.speak(texto, {
    ...OPCIONES_VOZ,
    voice: voz,
    onDone: alTerminar,
    onStopped: alTerminar,
    onError: alTerminar,
  });
}

export function hablar(texto: string, alTerminar?: () => void): void {
  void Speech.stop();
  if (estado === 'pendiente') {
    void prepararVoz().then(() => decir(texto, alTerminar));
    return;
  }
  decir(texto, alTerminar);
}

export function callar(): void {
  void Speech.stop();
}

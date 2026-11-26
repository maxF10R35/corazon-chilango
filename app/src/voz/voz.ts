/**
 * Voz de Cochi. Desde P15 (paso E) la genera nuestro servicio de voz con un modelo abierto, más humana que las del
 * aparato: la app pide el audio a la API (`POST /voz/cochi`) y lo reproduce desde un enlace temporal. El texto solo
 * va a nuestro servidor, nunca a servicios de otras empresas (docs/08 §8).
 *
 * Respaldo: si el servicio de voz no está, si falla o si todavía no hay usuario, se usa una voz del propio teléfono o
 * computadora (expo-speech), solo voces del aparato (auditoría de privacidad de P10): en el navegador, las voces
 * «de red» (`localService: false`, como las de Google en Chrome) mandan el texto a un servidor externo, y el texto
 * lleva nombres («¡Buenos días, Carmen!»); en Android, las que terminan en «network». Prefiere una voz de México; si
 * no, de Estados Unidos; si no, otra en español. Si no hay ninguna de las dos, Cochi no lee en voz alta y la app lo
 * dice (`estadoDeVoz`). En el navegador no se puede hablar antes del primer toque de la persona.
 */
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useSyncExternalStore } from 'react';

import { api, hayUsuario, type AudioDeCochi } from '../api/client';
import { partirEnOraciones } from './oraciones';

export const OPCIONES_VOZ: Speech.SpeechOptions = { language: 'es-MX', rate: 0.9 };
/** ⚙ Si el audio del servidor no avisa que terminó, se da por terminado esta cantidad de segundos después. */
const MARGEN_FIN_S = 3;

type Voz = Pick<Speech.Voice, 'identifier' | 'language'> & { localService?: boolean };
export type EstadoVoz = 'pendiente' | 'con_voz' | 'sin_voz';
/** Qué partes del servicio de voz están listas (`GET /voz/estado`); null mientras no se sabe. */
export type VozDelServidor = { vozATexto: boolean; vozDeCochi: boolean; voces: string[] };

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
/** La voz de Cochi que eligió la persona en Ajustes (null: la de omisión). Vive en memoria, como «Voz de Cochi». */
let vozElegida: string | null = null;
let aparatoListo = false;
let servidor: VozDelServidor | null = null;
let estado: EstadoVoz = 'pendiente';
let preparada: Promise<void> | null = null;
let consulta: Promise<void> | null = null;
const oyentes = new Set<() => void>();

function avisar(): void {
  oyentes.forEach(oyente => oyente());
}

function recalcular(): void {
  if (!aparatoListo) return;
  estado = voz || servidor?.vozDeCochi ? 'con_voz' : 'sin_voz';
  avisar();
}

/** Pregunta a la API qué partes de la voz están listas. Se repite al abrir cada plática. */
export function consultarVozDelServidor(): Promise<void> {
  consulta ??= api
    .estadoVoz()
    .then(e => {
      servidor = { vozATexto: e.voz_a_texto, vozDeCochi: e.voz_de_cochi, voces: e.voces ?? [] };
    })
    .catch(() => {
      servidor = { vozATexto: false, vozDeCochi: false, voces: [] };
    })
    .finally(() => {
      consulta = null;
      recalcular();
      avisar();
    });
  return consulta;
}

/** Busca la voz del aparato una sola vez y pregunta por la del servidor (al abrir la app o al primer uso). */
export function prepararVoz(): Promise<void> {
  preparada ??= Promise.all([
    Speech.getAvailableVoicesAsync()
      .then(voces => {
        voz = elegirVozDe(voces);
      })
      .catch(() => {
        voz = undefined;
      }),
    consultarVozDelServidor(),
  ]).then(() => {
    aparatoListo = true;
    recalcular();
  });
  return preparada;
}

export function estadoDeVoz(): EstadoVoz {
  return estado;
}

/** Para la interfaz: si Cochi puede leer en voz alta (mientras se averigua, «pendiente»). */
export function useEstadoDeVoz(): EstadoVoz {
  return useSyncExternalStore(suscribir, estadoDeVoz, estadoDeVoz);
}

/** Para la plática: si el servicio de voz puede escuchar (null mientras no se sabe). */
export function useVozDelServidor(): VozDelServidor | null {
  return useSyncExternalStore(
    suscribir,
    () => servidor,
    () => servidor,
  );
}

/** La voz de Cochi elegida, o la de omisión del servidor (la primera de sus voces). */
export function vozDeCochiElegida(): string | null {
  return vozElegida ?? servidor?.voces[0] ?? null;
}

export function useVozDeCochiElegida(): string | null {
  return useSyncExternalStore(suscribir, vozDeCochiElegida, vozDeCochiElegida);
}

export function elegirVozDeCochi(nueva: string): void {
  vozElegida = nueva;
  avisar();
}

function suscribir(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

// --- Hablar ----------------------------------------------------------------------------------------------------------

let turno = 0; // cada hablar() o callar() deja sin efecto lo que estaba por sonar
type Fin = 'fin' | 'error' | 'callado';
/** El audio que suena ahora (una oración). */
let sonando: { reproductor: AudioPlayer; acabar: (como: Fin) => void } | null = null;
/** La frase completa que dice la voz del servidor: a quién avisar cuando termine o se interrumpa. */
let enCurso: { alTerminar?: () => void } | null = null;

function decirConAparato(texto: string, alTerminar?: () => void): void {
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

/** Suena una oración; termina al acabar el audio, si falla o si se calla a Cochi. */
function reproducir(listo: AudioDeCochi): Promise<Fin> {
  return new Promise(resolver => {
    const reproductor = createAudioPlayer({ uri: `${api.url}${listo.audio}` });
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const acabar = (como: Fin) => {
      if (sonando?.reproductor !== reproductor) return;
      sonando = null;
      clearTimeout(reloj);
      try {
        reproductor.pause();
        reproductor.remove();
      } catch {
        // ya estaba suelto
      }
      resolver(como);
    };
    sonando = { reproductor, acabar };
    reloj = setTimeout(() => acabar('fin'), (listo.duracion_s + MARGEN_FIN_S) * 1000);
    reproductor.addListener('playbackStatusUpdate', status => {
      if (status.didJustFinish) acabar('fin');
      else if ((status as { error?: string | null }).error) acabar('error'); // p. ej. el navegador no lo dejó sonar
    });
    reproductor.play();
  });
}

/** Lo que falte lo dice la voz del aparato, y ella avisa al terminar. */
function seguirConAparato(resto: string): void {
  const alTerminar = enCurso?.alTerminar;
  enCurso = null;
  decirConAparato(resto, alTerminar);
}

async function decirConServidor(texto: string, mio: number, alTerminar?: () => void): Promise<void> {
  const oraciones = partirEnOraciones(texto);
  if (oraciones.length === 0) {
    alTerminar?.();
    return;
  }
  enCurso = { alTerminar };
  const elegida = vozDeCochiElegida();
  const conVoz = elegida && servidor?.voces.includes(elegida) ? elegida : undefined;
  const pedir = (i: number) => api.vozDeCochi(oraciones[i], conVoz);
  let siguiente: Promise<AudioDeCochi> | null = pedir(0);
  for (let i = 0; i < oraciones.length; i += 1) {
    let listo: AudioDeCochi;
    try {
      listo = await (siguiente as Promise<AudioDeCochi>);
    } catch {
      if (mio !== turno) return;
      // El servicio de voz no respondió: lo que falta y el resto de la plática, con la voz del aparato.
      if (servidor) servidor = { ...servidor, vozDeCochi: false };
      recalcular();
      seguirConAparato(oraciones.slice(i).join(' '));
      return;
    }
    if (mio !== turno) return;
    // Mientras suena esta oración se pide la siguiente.
    siguiente = i + 1 < oraciones.length ? pedir(i + 1) : null;
    siguiente?.catch(() => undefined); // si falla, se atiende al esperarla
    const fin = await reproducir(listo);
    if (mio !== turno || fin === 'callado') return;
    if (fin === 'error') {
      seguirConAparato(oraciones.slice(i).join(' '));
      return;
    }
  }
  const avisar = enCurso?.alTerminar;
  enCurso = null;
  avisar?.();
}

export function hablar(texto: string, alTerminar?: () => void): void {
  callar();
  const mio = turno;
  const decir = () => {
    if (mio !== turno) return;
    if (servidor?.vozDeCochi && hayUsuario()) void decirConServidor(texto, mio, alTerminar);
    else decirConAparato(texto, alTerminar);
  };
  const espera = estado === 'pendiente' ? prepararVoz() : consulta;
  if (espera) void espera.then(decir);
  else decir();
}

export function callar(): void {
  turno += 1;
  void Speech.stop();
  sonando?.acabar('callado');
  const pendiente = enCurso?.alTerminar;
  enCurso = null;
  pendiente?.(); // como el onStopped de la voz del aparato
}

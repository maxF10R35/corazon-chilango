/**
 * La voz de Cochi por oraciones (P16, #34): en vez de esperar el audio de toda la respuesta, la app pide la primera
 * oración, la reproduce y mientras tanto pide la siguiente. Las oraciones muy cortas («¡Hola, Carmen!», «Listo.»)
 * se juntan con la siguiente para no pedir audios de dos palabras.
 */

export const MINIMO_CARACTERES = 25; // ⚙

export function partirEnOraciones(texto: string, minimo: number = MINIMO_CARACTERES): string[] {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (!limpio) return [];
  // Una oración termina en . ! ? o … (con sus comillas o paréntesis de cierre); lo que quede al final, también cuenta.
  const partes = (limpio.match(/[^.!?…]+(?:[.!?…]+["»”')]*|$)/g) ?? [limpio]).map(p => p.trim()).filter(Boolean);
  const juntas: string[] = [];
  for (const parte of partes) {
    const ultima = juntas[juntas.length - 1];
    if (ultima !== undefined && ultima.length < minimo) juntas[juntas.length - 1] = `${ultima} ${parte}`;
    else juntas.push(parte);
  }
  return juntas;
}

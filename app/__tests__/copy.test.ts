import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { APP_NAME, ASSISTANT_NAME, ESTADOS_ALERTA, copy, formatear } from '../src/copy/es-MX';

const RAIZ = join(__dirname, '..', '..');
const leer = (archivo: string) => readFileSync(join(RAIZ, archivo), 'utf8');
const sinSaltos = (texto: string) => texto.replace(/\s+/g, ' ');

function cadenas(valor: unknown): string[] {
  if (typeof valor === 'string') return [valor];
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(cadenas);
  return [];
}

test('nombres de la app y del asistente en una sola constante (CLAUDE.md §3, regla 11)', () => {
  expect(APP_NAME).toBe('Corazón Chilango');
  expect(ASSISTANT_NAME).toBe('Cochi');
  expect(cadenas(copy).some(t => t.includes(APP_NAME) || t.includes(ASSISTANT_NAME))).toBe(false);
});

describe('textos fijos copiados tal cual de docs/04 §4', () => {
  const docs04 = sinSaltos(leer('docs/04_pantallas_y_lenguaje.md'));
  const fijos = [
    copy.comun.leyenda,
    formatear(copy.sos.aviso, { app: APP_NAME }),
    ...Object.values(copy.fijos),
    ...Object.values(copy.niveles),
  ];
  test.each(fijos)('«%s»', texto => {
    expect(docs04).toContain(texto);
  });
});

test('los estados de alerta son exactamente los de CLAUDE.md §4 y cada uno tiene su explicación', () => {
  const claude = leer('CLAUDE.md');
  const seccion = claude.slice(claude.indexOf('## 4. Estados válidos'), claude.indexOf('## 5.'));
  const enClaude = [...seccion.matchAll(/`([^`]+)`/g)].map(m => m[1]).filter(e => !e.includes('/'));
  expect([...ESTADOS_ALERTA]).toEqual(enClaude);
  expect(Object.keys(copy.estadosAlerta).sort()).toEqual([...ESTADOS_ALERTA].sort());
});

test('trato de usted: ningún texto usa formas de tú (salvo la opción «De tú» de la ficha)', () => {
  const tuteo = new Set(['tú', 'tu', 'tus', 'te', 'ti', 'contigo', 'tienes', 'puedes', 'quieres', 'necesitas', 'deseas', 'estás', 'eres', 'tuyo', 'tuya']);
  const permitidos = new Set<string>([copy.configuracion.tratoTu]);
  const conTuteo = cadenas(copy).filter(t => !permitidos.has(t)).filter(t =>
    t
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .some(palabra => tuteo.has(palabra)),
  );
  expect(conTuteo).toEqual([]);
});

test('formatear sustituye solo las claves que conoce', () => {
  expect(formatear('{a} y {b}', { a: 1 })).toBe('1 y {b}');
});

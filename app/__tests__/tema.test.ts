import {
  ESCALAS,
  PALETA,
  PALETA_ALTO_CONTRASTE,
  PARES_DE_BORDE,
  PARES_DE_TEXTO,
  TACTIL_MINIMO,
  contraste,
  crearTema,
} from '../src/theme';

describe('contraste (WCAG 2.x)', () => {
  test('negro sobre blanco es 21:1 y un color consigo mismo 1:1', () => {
    expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contraste('#006A6F', '#006A6F')).toBeCloseTo(1, 5);
  });

  test.each(PARES_DE_TEXTO)('texto %s sobre %s: AA (4.5:1) en la paleta normal', (texto, fondo) => {
    expect(contraste(PALETA[texto], PALETA[fondo])).toBeGreaterThanOrEqual(4.5);
  });

  test.each(PARES_DE_TEXTO)('texto %s sobre %s: 7:1 en alto contraste', (texto, fondo) => {
    expect(contraste(PALETA_ALTO_CONTRASTE[texto], PALETA_ALTO_CONTRASTE[fondo])).toBeGreaterThanOrEqual(7);
  });

  test.each(PARES_DE_BORDE)('borde %s sobre %s: 3:1 en ambas paletas', (borde, fondo) => {
    expect(contraste(PALETA[borde], PALETA[fondo])).toBeGreaterThanOrEqual(3);
    expect(contraste(PALETA_ALTO_CONTRASTE[borde], PALETA_ALTO_CONTRASTE[fondo])).toBeGreaterThanOrEqual(3);
  });

  test('el blanco sobre el naranja de acción no llega a AA: por eso el texto sobre naranja es oscuro', () => {
    expect(contraste('#FFFFFF', PALETA.accion)).toBeLessThan(4.5);
    expect(PALETA.sobreAccion).not.toBe('#FFFFFF');
  });
});

describe('escalas y objetivos táctiles (docs/04 §6)', () => {
  test('texto base ≥ 18 pt y ≥ 20 pt para la persona mayor', () => {
    expect(ESCALAS.general.base).toBeGreaterThanOrEqual(18);
    expect(ESCALAS.personaMayor.base).toBeGreaterThanOrEqual(20);
    expect(ESCALAS.personaMayor.chico).toBeGreaterThanOrEqual(18);
  });

  test('objetivo táctil ≥ 56 dp en ambas escalas', () => {
    expect(crearTema({ altoContraste: false, escala: 'general' }).tactil).toBeGreaterThanOrEqual(TACTIL_MINIMO);
    expect(crearTema({ altoContraste: true, escala: 'personaMayor' }).tactil).toBeGreaterThan(TACTIL_MINIMO);
  });

  test('el alto contraste cambia de paleta y la sombra usa su color', () => {
    const tema = crearTema({ altoContraste: true, escala: 'general' });
    expect(tema.colores).toBe(PALETA_ALTO_CONTRASTE);
    expect(tema.sombra).toContain(PALETA_ALTO_CONTRASTE.sombra);
  });
});

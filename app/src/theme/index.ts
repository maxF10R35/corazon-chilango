/**
 * Tema visual. Paleta tomada de _legacy_adultcare/Styles.tsx (identidad de docs/04):
 * verde azulado como color principal, naranja para acciones, rojo solo para SOS.
 * Contraste AA medido: texto blanco sobre `primario` 6.4:1; texto oscuro sobre `accion` 6.2:1
 * (blanco sobre `accion` da 2.7:1 y NO se usa para texto).
 */

export const colores = {
  primario: '#006A6F',
  primarioSuave: '#A0F0F5',
  sobrePrimario: '#FFFFFF',
  terciario: '#085244',
  terciarioSuave: '#AFEFDD',
  accion: '#FF7043',
  sobreAccion: '#1C1B1F',
  accionBorde: '#B12D00',
  accionSuave: '#FFDBD1',
  sos: '#BA1A1A',
  sobreSos: '#FFFFFF',
  texto: '#1C1B1F',
  textoSecundario: '#3E4949',
  borde: '#6F797A',
  bordeSuave: '#BEC9C9',
  fondo: '#F4F9F6',
  superficie: '#FFFFFF',
} as const;

/** Tamaños en pt. Base ≥ 18; en modo persona mayor ≥ 20 (docs/04 §6). */
export const tipografia = {
  base: 18,
  basePersonaMayor: 20,
  subtitulo: 22,
  titulo: 32,
  lineHeight: (tamano: number) => Math.round(tamano * 1.4),
} as const;

export const espacios = {
  xs: 4,
  s: 8,
  m: 16,
  l: 24,
  xl: 40,
} as const;

/** Objetivo táctil mínimo (CLAUDE.md §3, regla 9). */
export const TACTIL_MINIMO = 56;

export const bordes = {
  radio: 12,
  grueso: 3,
} as const;

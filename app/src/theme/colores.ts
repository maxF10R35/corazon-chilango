/**
 * Paletas de color. La normal viene de _legacy_adultcare/Styles.tsx (identidad de docs/04): verde azulado como
 * color principal, naranja para la acción principal y rojo SOLO para SOS. La de alto contraste lleva todo
 * texto a 7:1 o más. Las pruebas de __tests__/tema.test.ts miden cada par de PARES_DE_TEXTO y PARES_DE_BORDE.
 * El blanco sobre `accion` da 2.7:1: sobre naranja el texto siempre es oscuro (`sobreAccion`).
 */

export type Colores = {
  primario: string;
  primarioSuave: string;
  sobrePrimario: string;
  terciario: string;
  terciarioSuave: string;
  accion: string;
  sobreAccion: string;
  accionBorde: string;
  accionSuave: string;
  sos: string;
  sobreSos: string;
  texto: string;
  textoSecundario: string;
  borde: string;
  bordeFuerte: string;
  fondo: string;
  superficie: string;
  neutro: string;
  sombra: string;
};

export const PALETA: Colores = {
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
  bordeFuerte: '#1C1B1F',
  fondo: '#F4F9F6',
  superficie: '#FFFFFF',
  neutro: '#E3E6E6',
  sombra: '#1C1B1F',
};

export const PALETA_ALTO_CONTRASTE: Colores = {
  primario: '#00363A',
  primarioSuave: '#B8F6FA',
  sobrePrimario: '#FFFFFF',
  terciario: '#00382B',
  terciarioSuave: '#C6F6E6',
  accion: '#FF7043',
  sobreAccion: '#000000',
  accionBorde: '#000000',
  accionSuave: '#FFD3C4',
  sos: '#8C0009',
  sobreSos: '#FFFFFF',
  texto: '#000000',
  textoSecundario: '#000000',
  borde: '#000000',
  bordeFuerte: '#000000',
  fondo: '#FFFFFF',
  superficie: '#FFFFFF',
  neutro: '#E8E8E8',
  sombra: '#000000',
};

type Par = readonly [texto: keyof Colores, fondo: keyof Colores];

/** Texto sobre fondo que usa la app: AA (4.5:1) en la normal, 7:1 en alto contraste. */
export const PARES_DE_TEXTO: readonly Par[] = [
  ['texto', 'fondo'],
  ['texto', 'superficie'],
  ['textoSecundario', 'fondo'],
  ['textoSecundario', 'superficie'],
  ['primario', 'fondo'],
  ['primario', 'superficie'],
  ['terciario', 'superficie'],
  ['accionBorde', 'superficie'],
  ['accionBorde', 'accionSuave'],
  ['sobrePrimario', 'primario'],
  ['sobreAccion', 'accion'],
  ['sobreSos', 'sos'],
  ['texto', 'primarioSuave'],
  ['texto', 'terciarioSuave'],
  ['texto', 'accionSuave'],
  ['texto', 'neutro'],
  ['primario', 'primarioSuave'], // pestaña activa, opción elegida, iniciales del avatar (P10)
];

/** Bordes y elementos gráficos sobre su fondo: 3:1 (WCAG 1.4.11). */
export const PARES_DE_BORDE: readonly Par[] = [
  ['borde', 'superficie'],
  ['borde', 'fondo'],
  ['bordeFuerte', 'superficie'],
  ['primario', 'superficie'],
  ['sos', 'superficie'],
];

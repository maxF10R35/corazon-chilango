/**
 * Nunito: sans redondeada, cercana a la de las capturas. Cada peso es una familia (en Android `fontWeight`
 * no elige el peso de una fuente cargada). Tamaños en pt (docs/04 §6): texto base 18 y, para la persona mayor
 * y las pantallas de entrada, 20. Respetan el tamaño de letra del sistema (allowFontScaling).
 */

export const FUENTES = {
  regular: 'Nunito_400Regular',
  seminegrita: 'Nunito_600SemiBold',
  negrita: 'Nunito_700Bold',
  extra: 'Nunito_800ExtraBold',
} as const;

export type Escala = 'personaMayor' | 'general';

export type Tamanos = {
  chico: number;
  base: number;
  subtitulo: number;
  titulo: number;
  enorme: number;
};

export const ESCALAS: Record<Escala, Tamanos> = {
  personaMayor: { chico: 18, base: 20, subtitulo: 24, titulo: 32, enorme: 40 },
  general: { chico: 16, base: 18, subtitulo: 22, titulo: 28, enorme: 34 },
};

export const alturaDeLinea = (tamano: number) => Math.round(tamano * 1.4);

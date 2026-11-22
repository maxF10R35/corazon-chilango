import { PALETA, PALETA_ALTO_CONTRASTE, type Colores } from './colores';
import { ESCALAS, FUENTES, alturaDeLinea, type Escala, type Tamanos } from './tipografia';

export { contraste } from './contraste';
export { PALETA, PALETA_ALTO_CONTRASTE, PARES_DE_BORDE, PARES_DE_TEXTO, type Colores } from './colores';
export { ESCALAS, FUENTES, alturaDeLinea, type Escala, type Tamanos } from './tipografia';

/** Objetivo táctil mínimo (CLAUDE.md §3, regla 9); en la escala de la persona mayor es mayor. */
export const TACTIL_MINIMO = 56;
export const TACTIL_PERSONA_MAYOR = 64;

export const espacios = { xs: 4, s: 8, m: 16, l: 24, xl: 40 } as const;
export const bordes = { radio: 12, radioChico: 8, grueso: 3, delgado: 2 } as const;

export type Tema = {
  colores: Colores;
  tamanos: Tamanos;
  fuentes: typeof FUENTES;
  espacios: typeof espacios;
  bordes: typeof bordes;
  tactil: number;
  /** Sombra sólida desplazada de las capturas, sin difuminado. */
  sombra: string;
  altoContraste: boolean;
  escala: Escala;
  alturaDeLinea: (tamano: number) => number;
};

export function crearTema({ altoContraste, escala }: { altoContraste: boolean; escala: Escala }): Tema {
  const colores = altoContraste ? PALETA_ALTO_CONTRASTE : PALETA;
  return {
    colores,
    tamanos: ESCALAS[escala],
    fuentes: FUENTES,
    espacios,
    bordes,
    tactil: escala === 'personaMayor' ? TACTIL_PERSONA_MAYOR : TACTIL_MINIMO,
    sombra: `4px 4px 0px ${colores.sombra}`,
    altoContraste,
    escala,
    alturaDeLinea,
  };
}

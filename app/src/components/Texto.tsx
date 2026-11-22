import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native';

import type { Colores, Tamanos } from '../theme';
import { useTema } from '../theme/TemaContext';

type Peso = 'regular' | 'seminegrita' | 'negrita' | 'extra';

type Props = Omit<TextProps, 'style'> & {
  tamano?: keyof Tamanos;
  peso?: Peso;
  color?: keyof Colores;
  centrado?: boolean;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
};

/** Texto con la fuente, el tamaño y el color del tema; respeta el tamaño de letra del sistema. */
export function Texto({ tamano = 'base', peso = 'regular', color = 'texto', centrado, style, children, ...resto }: Props) {
  const tema = useTema();
  const puntos = tema.tamanos[tamano];
  return (
    <Text
      {...resto}
      style={[
        {
          fontFamily: tema.fuentes[peso],
          fontSize: puntos,
          lineHeight: tema.alturaDeLinea(puntos),
          color: tema.colores[color],
          textAlign: centrado ? 'center' : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

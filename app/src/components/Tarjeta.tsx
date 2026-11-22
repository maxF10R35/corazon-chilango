import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { Colores } from '../theme';
import { useTema } from '../theme/TemaContext';

/** Tarjeta blanca con borde grueso oscuro y sombra sólida desplazada (identidad de las capturas). */
export function Tarjeta({
  children,
  acento = 'bordeFuerte',
  style,
}: {
  children: ReactNode;
  acento?: keyof Colores;
  style?: StyleProp<ViewStyle>;
}) {
  const tema = useTema();
  return (
    <View
      style={[
        {
          backgroundColor: tema.colores.superficie,
          borderColor: tema.colores[acento],
          borderWidth: tema.bordes.grueso,
          borderRadius: tema.bordes.radio,
          padding: tema.espacios.m,
          gap: tema.espacios.s,
          boxShadow: tema.sombra,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

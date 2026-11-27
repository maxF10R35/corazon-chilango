import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import type { Colores } from '../theme';
import { useTema } from '../theme/TemaContext';

/**
 * Tarjeta blanca con borde grueso oscuro y sombra sólida desplazada (identidad de las capturas). `ligera` (P19, vistas
 * del familiar): borde delgado, sin sombra y menos relleno; la misma identidad, más moderna.
 */
export function Tarjeta({
  children,
  acento,
  ligera = false,
  style,
}: {
  children: ReactNode;
  acento?: keyof Colores;
  ligera?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const tema = useTema();
  if (ligera) {
    return (
      <View
        style={[
          {
            backgroundColor: tema.colores.superficie,
            borderColor: tema.colores[acento ?? 'borde'],
            borderWidth: 1,
            borderRadius: tema.bordes.radio,
            padding: tema.espacios.s + 4,
            gap: tema.espacios.s,
          },
          style,
        ]}
      >
        {children}
      </View>
    );
  }
  return (
    <View
      style={[
        {
          backgroundColor: tema.colores.superficie,
          borderColor: tema.colores[acento ?? 'bordeFuerte'],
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

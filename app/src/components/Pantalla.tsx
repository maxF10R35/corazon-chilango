import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { useTema } from '../theme/TemaContext';

/** Contenido desplazable con el fondo, los márgenes y la separación del tema. `pie` queda fijo abajo. */
export function Pantalla({ children, pie }: { children: ReactNode; pie?: ReactNode }) {
  const tema = useTema();
  const contenido = (
    <ScrollView
      style={{ flex: 1, backgroundColor: tema.colores.fondo }}
      contentContainerStyle={{ padding: tema.espacios.l, gap: tema.espacios.l, paddingBottom: tema.espacios.xl }}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
  if (!pie) return contenido;
  return (
    <View style={{ flex: 1, backgroundColor: tema.colores.fondo }}>
      {contenido}
      <View
        style={{
          padding: tema.espacios.m,
          gap: tema.espacios.s,
          backgroundColor: tema.colores.superficie,
          borderTopWidth: tema.bordes.grueso,
          borderTopColor: tema.colores.bordeFuerte,
        }}
      >
        {pie}
      </View>
    </View>
  );
}

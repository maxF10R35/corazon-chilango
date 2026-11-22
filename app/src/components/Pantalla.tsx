import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import { useTema } from '../theme/TemaContext';

/** Contenido desplazable con el fondo, los márgenes y la separación del tema. */
export function Pantalla({ children }: { children: ReactNode }) {
  const tema = useTema();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tema.colores.fondo }}
      contentContainerStyle={{ padding: tema.espacios.l, gap: tema.espacios.l, paddingBottom: tema.espacios.xl }}
    >
      {children}
    </ScrollView>
  );
}

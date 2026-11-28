import type { ReactNode } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { useTema } from '../theme/TemaContext';

/** Contenido desplazable con el fondo, los márgenes y la separación del tema. `cabecera` queda fija arriba (p. ej.
 * la leyenda, visible sin desplazar) y `pie` fijo abajo. P20 (#43): al escribir, se desplaza solo para que la caja
 * enfocada quede arriba del teclado (docs/04 §6). */
export function Pantalla({ children, pie, cabecera }: { children: ReactNode; pie?: ReactNode; cabecera?: ReactNode }) {
  const tema = useTema();
  const contenido = (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: tema.colores.fondo }}
      contentContainerStyle={{ padding: tema.espacios.l, gap: tema.espacios.l, paddingBottom: tema.espacios.xl }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={tema.espacios.xl}
    >
      {children}
    </KeyboardAwareScrollView>
  );
  if (!pie && !cabecera) return contenido;
  return (
    <View style={{ flex: 1, backgroundColor: tema.colores.fondo }}>
      {cabecera && (
        <View
          style={{
            paddingHorizontal: tema.espacios.l,
            paddingVertical: tema.espacios.s,
            backgroundColor: tema.colores.superficie,
            borderBottomWidth: tema.bordes.delgado,
            borderBottomColor: tema.colores.borde,
          }}
        >
          {cabecera}
        </View>
      )}
      {contenido}
      {pie && (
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
      )}
    </View>
  );
}

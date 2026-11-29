import { useCallback, useState, type ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';

import { copy } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';

/** Contenido desplazable con el fondo, los márgenes y la separación del tema. `cabecera` queda fija arriba (p. ej.
 * la leyenda, visible sin desplazar) y `pie` fijo abajo. P20 (#43): al escribir, se desplaza solo para que la caja
 * enfocada quede arriba del teclado (docs/04 §6). P22 (#56): con `alActualizar`, deslizar hacia abajo vuelve a pedir
 * los datos de la vista al momento. */
export function Pantalla({
  children,
  pie,
  cabecera,
  alActualizar,
}: {
  children: ReactNode;
  pie?: ReactNode;
  cabecera?: ReactNode;
  alActualizar?: () => unknown;
}) {
  const tema = useTema();
  const [actualizando, setActualizando] = useState(false);
  const actualizar = useCallback(async () => {
    if (!alActualizar) return;
    setActualizando(true);
    try {
      await alActualizar();
    } finally {
      setActualizando(false);
    }
  }, [alActualizar]);
  const contenido = (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: tema.colores.fondo }}
      contentContainerStyle={{ padding: tema.espacios.l, gap: tema.espacios.l, paddingBottom: tema.espacios.xl }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={tema.espacios.xl}
      testID="pantalla"
      refreshControl={
        alActualizar ? (
          <RefreshControl
            refreshing={actualizando}
            onRefresh={() => void actualizar()}
            colors={[tema.colores.primario]}
            tintColor={tema.colores.primario}
            title={copy.comun.actualizando}
            accessibilityLabel={copy.comun.actualizar}
          />
        ) : undefined
      }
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

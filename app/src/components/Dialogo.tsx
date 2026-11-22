import { useCallback, useState } from 'react';
import { Modal, View } from 'react-native';

import { useTema } from '../theme/TemaContext';
import { BotonEscuchar } from './BotonEscuchar';
import { BotonGrande } from './BotonGrande';
import { Texto } from './Texto';

export type TextosConfirmacion = { titulo: string; mensaje: string; confirmar: string; cancelar: string };

/** Pregunta de confirmación con lectura en voz alta. "Cancelar" es la opción que no cambia nada. */
export function Dialogo({ textos, onResponder }: { textos: TextosConfirmacion | null; onResponder: (si: boolean) => void }) {
  const tema = useTema();
  return (
    <Modal visible={textos !== null} transparent animationType="none" onRequestClose={() => onResponder(false)}>
      <View style={{ flex: 1, justifyContent: 'center', padding: tema.espacios.l, backgroundColor: 'rgba(0,0,0,0.55)' }}>
        {textos && (
          <View
            accessibilityViewIsModal
            style={{
              backgroundColor: tema.colores.superficie,
              borderColor: tema.colores.bordeFuerte,
              borderWidth: tema.bordes.grueso,
              borderRadius: tema.bordes.radio,
              padding: tema.espacios.l,
              gap: tema.espacios.m,
              boxShadow: tema.sombra,
            }}
          >
            <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
              {textos.titulo}
            </Texto>
            <Texto>{textos.mensaje}</Texto>
            <BotonEscuchar texto={textos.mensaje} tema={textos.titulo} />
            <BotonGrande texto={textos.cancelar} onPress={() => onResponder(false)} />
            <BotonGrande texto={textos.confirmar} variante="secundario" onPress={() => onResponder(true)} />
          </View>
        )}
      </View>
    </Modal>
  );
}

/** `confirmar(textos)` abre el diálogo y resuelve true/false; `dialogo` va en la pantalla. */
export function useConfirmacion() {
  const [pendiente, setPendiente] = useState<{ textos: TextosConfirmacion; resolver: (si: boolean) => void } | null>(
    null,
  );
  const confirmar = useCallback(
    (textos: TextosConfirmacion) => new Promise<boolean>(resolver => setPendiente({ textos, resolver })),
    [],
  );
  const dialogo = (
    <Dialogo
      textos={pendiente?.textos ?? null}
      onResponder={si => {
        pendiente?.resolver(si);
        setPendiente(null);
      }}
    />
  );
  return { confirmar, dialogo };
}

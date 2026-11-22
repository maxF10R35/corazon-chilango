import { Pressable } from 'react-native';

import { useTema } from '../theme/TemaContext';
import { Icono } from './Icono';
import { Texto } from './Texto';

/** Opción de una sola elección (radio) con ícono de marcado y texto; ≥ 56 dp. */
export function Opcion({
  texto,
  elegida,
  onElegir,
  deshabilitada,
}: {
  texto: string;
  elegida: boolean;
  onElegir: () => void;
  deshabilitada?: boolean;
}) {
  const tema = useTema();
  return (
    <Pressable
      onPress={onElegir}
      disabled={deshabilitada}
      accessibilityRole="radio"
      accessibilityLabel={texto}
      accessibilityState={{ checked: elegida, disabled: !!deshabilitada }}
      style={{
        minHeight: tema.tactil,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tema.espacios.s,
        paddingHorizontal: tema.espacios.m,
        borderWidth: tema.bordes.grueso,
        borderRadius: tema.bordes.radio,
        borderColor: elegida ? tema.colores.primario : tema.colores.borde,
        backgroundColor: elegida ? tema.colores.primarioSuave : tema.colores.superficie,
        opacity: deshabilitada ? 0.55 : 1,
      }}
    >
      <Icono
        nombre={elegida ? 'radiobox-marked' : 'radiobox-blank'}
        tamano={tema.tamanos.subtitulo}
        color={elegida ? tema.colores.primario : tema.colores.texto}
      />
      <Texto peso={elegida ? 'extra' : 'regular'} style={{ flexShrink: 1 }}>
        {texto}
      </Texto>
    </Pressable>
  );
}

import { Pressable, View } from 'react-native';

import { copy } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { Icono } from './Icono';
import { Texto } from './Texto';

/** Interruptor grande (≥ 56 dp) con texto «Activo/Apagado» e ícono: el color no es la única señal. */
export function InterruptorGrande({
  etiqueta,
  activo,
  onCambio,
  deshabilitado,
}: {
  etiqueta: string;
  activo: boolean;
  onCambio: (nuevo: boolean) => void;
  deshabilitado?: boolean;
}) {
  const tema = useTema();
  return (
    <Pressable
      onPress={() => onCambio(!activo)}
      disabled={deshabilitado}
      accessibilityRole="switch"
      accessibilityLabel={etiqueta}
      accessibilityState={{ checked: activo, disabled: !!deshabilitado }}
      style={({ pressed }) => ({
        minHeight: tema.tactil,
        flexDirection: 'row',
        alignItems: 'center',
        gap: tema.espacios.s,
        alignSelf: 'flex-start',
        paddingHorizontal: tema.espacios.m,
        borderWidth: tema.bordes.grueso,
        borderRadius: tema.bordes.radio,
        borderColor: activo ? tema.colores.primario : tema.colores.borde,
        backgroundColor: activo ? tema.colores.primarioSuave : tema.colores.neutro,
        opacity: deshabilitado ? 0.6 : 1,
        transform: pressed ? [{ translateX: 1 }, { translateY: 1 }] : undefined,
      })}
    >
      <View>
        <Icono
          nombre={activo ? 'toggle-switch' : 'toggle-switch-off-outline'}
          tamano={tema.tamanos.titulo}
          color={activo ? tema.colores.primario : tema.colores.texto}
        />
      </View>
      <Texto peso="extra">{activo ? copy.permisos.activo : copy.permisos.apagado}</Texto>
    </Pressable>
  );
}

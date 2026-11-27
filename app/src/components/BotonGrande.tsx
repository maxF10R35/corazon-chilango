import { Pressable, StyleSheet, View } from 'react-native';

import type { Colores } from '../theme';
import { useTema } from '../theme/TemaContext';
import { Icono, type NombreIcono } from './Icono';
import { Texto } from './Texto';

export type Variante = 'principal' | 'accion' | 'secundario' | 'sos';

const COLORES: Record<Variante, { fondo: keyof Colores; texto: keyof Colores; borde: keyof Colores }> = {
  principal: { fondo: 'primario', texto: 'sobrePrimario', borde: 'bordeFuerte' },
  accion: { fondo: 'accion', texto: 'sobreAccion', borde: 'accionBorde' },
  secundario: { fondo: 'superficie', texto: 'primario', borde: 'primario' },
  sos: { fondo: 'sos', texto: 'sobreSos', borde: 'bordeFuerte' },
};

type Props = {
  texto: string;
  onPress: () => void;
  variante?: Variante;
  icono?: NombreIcono;
  /** Etiqueta para el lector de pantalla si el texto visible no basta. */
  etiqueta?: string;
  ayuda?: string;
  deshabilitado?: boolean;
  testID?: string;
  /** P19, vistas del familiar: borde delgado y sin sombra; el mismo objetivo táctil. */
  ligero?: boolean;
};

/** Botón con objetivo táctil ≥ 56 dp (64 en la escala de la persona mayor), borde grueso y sombra sólida. */
export function BotonGrande({ texto, onPress, variante = 'principal', icono, etiqueta, ayuda, deshabilitado, testID, ligero = false }: Props) {
  const tema = useTema();
  const c = COLORES[variante];
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={deshabilitado}
      accessibilityRole="button"
      accessibilityLabel={etiqueta ?? texto}
      accessibilityHint={ayuda}
      accessibilityState={{ disabled: !!deshabilitado }}
      style={({ pressed }) => [
        estilos.boton,
        {
          minHeight: tema.tactil,
          paddingHorizontal: tema.espacios.m,
          paddingVertical: tema.espacios.s,
          borderRadius: tema.bordes.radio,
          borderWidth: ligero ? tema.bordes.delgado : tema.bordes.grueso,
          borderColor: tema.colores[ligero && variante === 'principal' ? c.fondo : c.borde],
          backgroundColor: pressed && ligero && variante === 'secundario' ? tema.colores.primarioSuave : tema.colores[c.fondo],
          boxShadow: pressed || deshabilitado || ligero ? undefined : tema.sombra,
          transform: pressed && !ligero ? [{ translateX: 2 }, { translateY: 2 }] : undefined,
          opacity: deshabilitado ? 0.55 : 1,
        },
      ]}
    >
      <View style={estilos.contenido}>
        {icono && <Icono nombre={icono} tamano={tema.tamanos.subtitulo} color={tema.colores[c.texto]} />}
        <Texto tamano="base" peso="extra" color={c.texto} centrado style={estilos.texto}>
          {texto}
        </Texto>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  boton: { alignSelf: 'stretch', justifyContent: 'center' },
  contenido: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  texto: { flexShrink: 1 },
});

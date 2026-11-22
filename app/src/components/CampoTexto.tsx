import { TextInput, View, type TextInputProps } from 'react-native';

import { useTema } from '../theme/TemaContext';
import { Texto } from './Texto';

/** Campo con etiqueta visible, letra del tema y altura táctil. */
export function CampoTexto({
  etiqueta,
  ayuda,
  valor,
  onCambio,
  ...resto
}: { etiqueta: string; ayuda?: string; valor: string; onCambio: (texto: string) => void } & Omit<
  TextInputProps,
  'value' | 'onChangeText' | 'style'
>) {
  const tema = useTema();
  return (
    <View style={{ gap: tema.espacios.xs }}>
      <Texto peso="negrita">{etiqueta}</Texto>
      <TextInput
        {...resto}
        value={valor}
        onChangeText={onCambio}
        accessibilityLabel={etiqueta}
        accessibilityHint={ayuda}
        placeholderTextColor={tema.colores.textoSecundario}
        style={{
          minHeight: tema.tactil,
          paddingHorizontal: tema.espacios.m,
          borderWidth: tema.bordes.grueso,
          borderColor: tema.colores.bordeFuerte,
          borderRadius: tema.bordes.radio,
          backgroundColor: tema.colores.superficie,
          color: tema.colores.texto,
          fontFamily: tema.fuentes.regular,
          fontSize: tema.tamanos.base,
        }}
      />
      {ayuda && (
        <Texto tamano="chico" color="textoSecundario">
          {ayuda}
        </Texto>
      )}
    </View>
  );
}

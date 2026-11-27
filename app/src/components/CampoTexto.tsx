import { TextInput, View, type TextInputProps } from 'react-native';

import { useTema } from '../theme/TemaContext';
import { Icono } from './Icono';
import { Texto } from './Texto';

/** Campo con etiqueta visible, letra del tema y altura táctil. `error` se muestra con ícono y texto (no solo color). */
export function CampoTexto({
  etiqueta,
  ayuda,
  error,
  valor,
  onCambio,
  ...resto
}: { etiqueta: string; ayuda?: string; error?: string; valor: string; onCambio: (texto: string) => void } & Omit<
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
        accessibilityHint={error ?? ayuda}
        placeholderTextColor={tema.colores.textoSecundario}
        style={{
          minHeight: tema.tactil,
          paddingHorizontal: tema.espacios.m,
          borderWidth: tema.bordes.grueso,
          borderColor: error ? tema.colores.accionBorde : tema.colores.bordeFuerte,
          borderRadius: tema.bordes.radio,
          backgroundColor: tema.colores.superficie,
          color: tema.colores.texto,
          fontFamily: tema.fuentes.regular,
          fontSize: tema.tamanos.base,
        }}
      />
      {error && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.xs }}>
          <Icono nombre="alert-circle-outline" tamano={tema.tamanos.base} color={tema.colores.texto} />
          <Texto tamano="chico" peso="negrita" accessibilityRole="alert" style={{ flexShrink: 1 }}>
            {error}
          </Texto>
        </View>
      )}
      {ayuda && (
        <Texto tamano="chico" color="textoSecundario">
          {ayuda}
        </Texto>
      )}
    </View>
  );
}

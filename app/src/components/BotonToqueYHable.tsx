import { Pressable, View } from 'react-native';

import { ASSISTANT_NAME, copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { Icono } from './Icono';
import { Texto } from './Texto';

/** Botón circular grande de la pantalla A (pantalla_principal.png, con trato de usted). */
export function BotonToqueYHable({ onPress }: { onPress: () => void }) {
  const tema = useTema();
  const diametro = 260; // más alto desde P19: es lo principal de «Platicar»
  return (
    <View style={{ alignItems: 'center' }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={formatear(copy.platicar.toqueEtiqueta, { asistente: ASSISTANT_NAME })}
        style={({ pressed }) => ({
          width: diametro,
          height: diametro,
          borderRadius: diametro / 2,
          alignItems: 'center',
          justifyContent: 'center',
          gap: tema.espacios.s,
          backgroundColor: tema.colores.primario,
          borderWidth: tema.bordes.grueso * 2,
          borderColor: tema.colores.bordeFuerte,
          boxShadow: pressed ? undefined : tema.sombra,
          transform: pressed ? [{ translateX: 2 }, { translateY: 2 }] : undefined,
        })}
      >
        <Icono nombre="microphone" tamano={tema.tamanos.enorme * 1.5} color={tema.colores.sobrePrimario} />
        <Texto tamano="titulo" peso="extra" color="sobrePrimario" centrado>
          {copy.platicar.toqueYHable}
        </Texto>
      </Pressable>
    </View>
  );
}

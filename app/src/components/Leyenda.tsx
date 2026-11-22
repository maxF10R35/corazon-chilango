import { View } from 'react-native';

import { copy } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { Icono } from './Icono';
import { Texto } from './Texto';

/** Leyenda fija en toda vista del familiar que muestre señales (CLAUDE.md §3, regla 8). */
export function Leyenda() {
  const tema = useTema();
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={copy.comun.leyenda}
      style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}
    >
      <Icono nombre="information-outline" tamano={tema.tamanos.base} color={tema.colores.textoSecundario} />
      <Texto tamano="chico" peso="seminegrita" color="textoSecundario" style={{ flexShrink: 1 }}>
        {copy.comun.leyenda}
      </Texto>
    </View>
  );
}

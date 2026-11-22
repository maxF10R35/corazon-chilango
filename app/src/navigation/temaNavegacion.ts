import type { Theme } from '@react-navigation/native';

import type { Tema } from '../theme';

/** Colores y fuentes del tema para React Navigation (barra de pestañas y transiciones). */
export function temaDeNavegacion(tema: Tema): Theme {
  const { colores, fuentes } = tema;
  return {
    dark: false,
    colors: {
      primary: colores.primario,
      background: colores.fondo,
      card: colores.superficie,
      text: colores.texto,
      border: colores.bordeFuerte,
      notification: colores.accion,
    },
    fonts: {
      regular: { fontFamily: fuentes.regular, fontWeight: '400' },
      medium: { fontFamily: fuentes.seminegrita, fontWeight: '600' },
      bold: { fontFamily: fuentes.negrita, fontWeight: '700' },
      heavy: { fontFamily: fuentes.extra, fontWeight: '800' },
    },
  };
}

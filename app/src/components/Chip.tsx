import { View } from 'react-native';

import type { Colores } from '../theme';
import { useTema } from '../theme/TemaContext';
import { Icono, type NombreIcono } from './Icono';
import { Texto } from './Texto';

export type Tono = 'primario' | 'terciario' | 'accion' | 'neutro';

const FONDOS: Record<Tono, keyof Colores> = {
  primario: 'primarioSuave',
  terciario: 'terciarioSuave',
  accion: 'accionSuave',
  neutro: 'neutro',
};

/** Etiqueta con ícono y texto: el color nunca es la única señal (docs/04 §6). */
export function Chip({ texto, icono, tono = 'neutro', etiqueta }: { texto: string; icono: NombreIcono; tono?: Tono; etiqueta?: string }) {
  const tema = useTema();
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={etiqueta ?? texto}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: tema.espacios.xs,
        paddingHorizontal: tema.espacios.s,
        paddingVertical: tema.espacios.xs,
        borderRadius: tema.bordes.radioChico,
        borderWidth: tema.bordes.delgado,
        borderColor: tema.colores.bordeFuerte,
        backgroundColor: tema.colores[FONDOS[tono]],
      }}
    >
      <Icono nombre={icono} tamano={tema.tamanos.base} color={tema.colores.texto} />
      <Texto tamano="chico" peso="negrita">
        {texto}
      </Texto>
    </View>
  );
}

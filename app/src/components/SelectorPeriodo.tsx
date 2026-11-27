import { Pressable, View } from 'react-native';

import { copy } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { Icono } from './Icono';
import { Texto } from './Texto';

export type Semanas = 2 | 4;

const OPCIONES: { semanas: Semanas; texto: string }[] = [
  { semanas: 2, texto: copy.panelFamiliar.dosSemanas },
  { semanas: 4, texto: copy.panelFamiliar.cuatroSemanas },
];

/**
 * «2 semanas | 4 semanas» (P19) para el panel y los eventos del familiar. Elección única (radio) con ícono de marcado,
 * letra más gruesa y fondo: el color nunca es la única señal (docs/04 §6). Cada opción ≥ 56 dp.
 */
export function SelectorPeriodo({ semanas, onCambio }: { semanas: Semanas; onCambio: (semanas: Semanas) => void }) {
  const tema = useTema();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={copy.panelFamiliar.periodo} style={{ gap: tema.espacios.xs }}>
      <Texto tamano="chico" peso="seminegrita" color="textoSecundario">
        {copy.panelFamiliar.periodo}
      </Texto>
      <View style={{ flexDirection: 'row', gap: tema.espacios.s }}>
        {OPCIONES.map(o => {
          const elegida = o.semanas === semanas;
          return (
            <Pressable
              key={o.semanas}
              onPress={() => onCambio(o.semanas)}
              accessibilityRole="radio"
              accessibilityLabel={o.texto}
              accessibilityState={{ checked: elegida }}
              style={{
                flex: 1,
                minHeight: tema.tactil,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: tema.espacios.xs,
                paddingHorizontal: tema.espacios.s,
                borderRadius: tema.bordes.radio,
                borderWidth: tema.bordes.delgado,
                borderColor: elegida ? tema.colores.primario : tema.colores.borde,
                backgroundColor: elegida ? tema.colores.primarioSuave : tema.colores.superficie,
              }}
            >
              <Icono nombre={elegida ? 'radiobox-marked' : 'radiobox-blank'} tamano={tema.tamanos.base} color={tema.colores.texto} />
              <Texto peso={elegida ? 'extra' : 'regular'}>{o.texto}</Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

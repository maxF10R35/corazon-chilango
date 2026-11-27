import { View } from 'react-native';

import { copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { BotonGrande } from './BotonGrande';
import { Texto } from './Texto';

const t = copy.medicamentos;

/** «HH:MM» más (o menos) `minutos`, dando la vuelta al día. */
export function moverHora(hora: string, minutos: number): string {
  const [h, m] = hora.split(':').map(Number);
  const total = (((h * 60 + m + minutos) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Elegir una hora sin teclado (P19): la hora en grande y cuatro botones grandes (≥ 56 dp) para moverla una hora o
 * quince minutos. Más fácil para una persona mayor que un reloj de rueda.
 */
export function SelectorHora({ hora, onCambio, ligero = false }: { hora: string; onCambio: (hora: string) => void; ligero?: boolean }) {
  const tema = useTema();
  const fila = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: tema.espacios.s };
  return (
    <View style={{ gap: tema.espacios.s }}>
      <Texto tamano="titulo" peso="extra" accessibilityLiveRegion="polite">
        {formatear(t.hora, { hora })}
      </Texto>
      <View style={fila}>
        <BotonGrande texto={t.menosHora} etiqueta={t.menosHoraEtiqueta} variante="secundario" ligero={ligero} onPress={() => onCambio(moverHora(hora, -60))} />
        <BotonGrande texto={t.masHora} etiqueta={t.masHoraEtiqueta} variante="secundario" ligero={ligero} onPress={() => onCambio(moverHora(hora, 60))} />
      </View>
      <View style={fila}>
        <BotonGrande texto={t.menosMinutos} etiqueta={t.menosMinutosEtiqueta} variante="secundario" ligero={ligero} onPress={() => onCambio(moverHora(hora, -15))} />
        <BotonGrande texto={t.masMinutos} etiqueta={t.masMinutosEtiqueta} variante="secundario" ligero={ligero} onPress={() => onCambio(moverHora(hora, 15))} />
      </View>
    </View>
  );
}

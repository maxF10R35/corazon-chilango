import { View } from 'react-native';

import { ASSISTANT_NAME, copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { useEstadoDeVoz } from '../voz/voz';
import { Icono } from './Icono';
import { Texto } from './Texto';

/**
 * Aviso discreto cuando el aparato no tiene una voz en español propia: Cochi no lee en voz alta, porque una voz de
 * red mandaría el texto (con nombres) a un servidor externo (auditoría de privacidad de P10).
 */
export function AvisoSinVoz() {
  const tema = useTema();
  if (useEstadoDeVoz() !== 'sin_voz') return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}>
      <Icono nombre="volume-off" tamano={tema.tamanos.base} color={tema.colores.textoSecundario} />
      <Texto tamano="chico" color="textoSecundario" style={{ flex: 1 }}>
        {formatear(copy.escuchar.sinVozLocal, { asistente: ASSISTANT_NAME })}
      </Texto>
    </View>
  );
}

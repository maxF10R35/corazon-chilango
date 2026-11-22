import { ActivityIndicator, View } from 'react-native';

import type { ErrorApi } from '../api/client';
import { copy } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { BotonGrande } from './BotonGrande';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

export function Cargando() {
  const tema = useTema();
  return (
    <View accessible accessibilityLabel={copy.comun.cargando} style={{ alignItems: 'center', gap: tema.espacios.s }}>
      <ActivityIndicator size="large" color={tema.colores.primario} />
      <Texto color="textoSecundario">{copy.comun.cargando}</Texto>
    </View>
  );
}

export function ErrorCarga({ error, reintentar }: { error: ErrorApi; reintentar: () => void }) {
  return (
    <Tarjeta acento="accionBorde">
      <Texto peso="negrita" accessibilityRole="alert">
        {error.message}
      </Texto>
      <BotonGrande texto={copy.comun.reintentar} variante="secundario" icono="refresh" onPress={reintentar} />
    </Tarjeta>
  );
}

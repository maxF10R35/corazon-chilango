import { View } from 'react-native';

import type { TipoConsentimiento } from '../api/client';
import { copy } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { Chip } from './Chip';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

const t = copy.ajustes;
const SIN_CHIP: TipoConsentimiento[] = ['ubicacion'];

/** Los permisos que la persona tiene activos, con texto e ícono. Desde P19 viven en Ajustes (antes en «Platicar»). */
export function PermisosActivos({ activos }: { activos: TipoConsentimiento[] }) {
  const tema = useTema();
  const visibles = activos.filter(a => !SIN_CHIP.includes(a));
  return (
    <Tarjeta>
      <Texto peso="extra" accessibilityRole="header">
        {t.permisosActivos}
      </Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: tema.espacios.s }}>
        {visibles.length === 0 ? (
          <Chip texto={t.sinPermisos} icono="shield-off-outline" />
        ) : (
          visibles.map(tipo => <Chip key={tipo} texto={t.chips[tipo]} icono="shield-check-outline" tono="terciario" />)
        )}
      </View>
    </Tarjeta>
  );
}

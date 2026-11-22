import { View } from 'react-native';

import type { BannerAviso as Aviso } from '../api/client';
import { copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { BotonGrande } from './BotonGrande';
import { Icono } from './Icono';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

/** Texto del banner (docs/04 §4): R1 «le gustaría platicar»; R2 «para que se comunique con usted». */
export function textoDelBanner(aviso: Aviso): string {
  const familiar = aviso.nombre ?? copy.platicar.bannerCoordinacion;
  return formatear(aviso.regla === 'R1' ? copy.fijos.bannerR1 : copy.fijos.bannerR2, { familiar });
}

/** Banner discreto arriba de la pantalla, fuera de crisis: avisa a quién se le avisó. */
export function BannerAviso({ aviso, onCerrar }: { aviso: Aviso; onCerrar?: () => void }) {
  const tema = useTema();
  return (
    <Tarjeta acento="primario" style={{ backgroundColor: tema.colores.primarioSuave }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}>
        <Icono nombre="bell-check-outline" tamano={tema.tamanos.subtitulo} color={tema.colores.texto} />
        <Texto peso="negrita" accessibilityLiveRegion="polite" style={{ flexShrink: 1 }}>
          {textoDelBanner(aviso)}
        </Texto>
      </View>
      {onCerrar && <BotonGrande texto={copy.platicar.entendido} variante="secundario" onPress={onCerrar} />}
    </Tarjeta>
  );
}

import { copy } from '../copy/es-MX';
import { usePermisoDeAvisosPush } from '../recordatorios/avisosPush';
import { BotonGrande } from './BotonGrande';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

const t = copy.avisosPush;

/**
 * «Avisos en este teléfono» (P23, docs/04 §3 punto 1h): arriba de Alertas (familiar) y de Pendientes (Coordinación),
 * solo en modo real, mientras no haya permiso. Primero se explica para qué es y la persona decide (como el micrófono).
 */
export function TarjetaAvisosPush() {
  const { visible, permiso, permitir, posponer } = usePermisoDeAvisosPush();
  if (!visible) return null;
  return (
    <Tarjeta acento="primario">
      <Texto peso="negrita" accessibilityRole="header">
        {t.titulo}
      </Texto>
      {permiso === 'negado' ? (
        <Texto>{t.negado}</Texto>
      ) : (
        <>
          <Texto>{t.detalle}</Texto>
          <BotonGrande texto={t.permitir} icono="bell-ring-outline" onPress={() => void permitir()} />
        </>
      )}
      <BotonGrande texto={t.ahoraNo} variante="secundario" onPress={posponer} />
    </Tarjeta>
  );
}

import type { PersonaDeFamiliar } from '../../api/client';
import { Avatar } from '../../components/Avatar';
import { BotonGrande } from '../../components/BotonGrande';
import { CuentaSesion } from '../../components/CuentaSesion';
import { Pantalla } from '../../components/Pantalla';
import { TarjetaInvitaciones } from '../../components/TarjetaInvitaciones';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';

/** Si el familiar acompaña a más de una persona, primero elige a quién ver. */
export function SeleccionPersona({
  personas,
  onElegir,
  alResponder,
}: {
  personas: PersonaDeFamiliar[];
  onElegir: (id: string) => void;
  alResponder?: () => unknown;
}) {
  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {copy.familiar.elegirPersona}
      </Texto>
      <TarjetaInvitaciones alResponder={alResponder} />
      {personas.map(p => (
        <Tarjeta key={p.persona_id} acento="primario">
          <Avatar nombre={p.alias} />
          <Texto tamano="subtitulo" peso="extra">
            {p.alias}
          </Texto>
          <BotonGrande texto={formatear(copy.familiar.verA, { alias: p.alias })} icono="arrow-right" onPress={() => onElegir(p.persona_id)} />
        </Tarjeta>
      ))}
      <CuentaSesion />
    </Pantalla>
  );
}

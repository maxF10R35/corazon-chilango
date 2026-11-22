import { copy, formatear } from '../copy/es-MX';
import { Chip } from './Chip';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

/** Aviso de una pantalla que se completa en una fase siguiente (P07–P09). */
export function Provisional({ titulo, descripcion, fase }: { titulo: string; descripcion: string; fase: number }) {
  return (
    <Tarjeta acento="primario">
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {titulo}
      </Texto>
      <Texto>{descripcion}</Texto>
      <Chip texto={formatear(copy.provisional.llegaEn, { fase })} icono="progress-wrench" tono="primario" />
    </Tarjeta>
  );
}

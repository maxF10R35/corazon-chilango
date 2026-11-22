import { Pantalla } from '../../components/Pantalla';
import { Provisional } from '../../components/Provisional';
import { copy } from '../../copy/es-MX';

/** Contactos (provisional): se completa en el paso D de P08. */
export function ContactosFamiliar() {
  return (
    <Pantalla>
      <Provisional titulo={copy.provisional.contactos.titulo} descripcion={copy.provisional.contactos.descripcion} fase={8} />
    </Pantalla>
  );
}

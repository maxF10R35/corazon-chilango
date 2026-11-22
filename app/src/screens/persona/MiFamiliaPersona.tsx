import { Pantalla } from '../../components/Pantalla';
import { Provisional } from '../../components/Provisional';
import { copy } from '../../copy/es-MX';

/** Mi familia (provisional): se completa en el paso D de P07. */
export function MiFamiliaPersona() {
  return (
    <Pantalla>
      <Provisional titulo={copy.provisional.miFamilia.titulo} descripcion={copy.provisional.miFamilia.descripcion} fase={7} />
    </Pantalla>
  );
}

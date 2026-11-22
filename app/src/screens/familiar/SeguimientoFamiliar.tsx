import { Pantalla } from '../../components/Pantalla';
import { Provisional } from '../../components/Provisional';
import { copy } from '../../copy/es-MX';

/** Pantallas B y C del familiar (provisional): llegan en P08. */
export function SeguimientoFamiliar() {
  return (
    <Pantalla>
      <Provisional titulo={copy.provisional.familiar.titulo} descripcion={copy.provisional.familiar.descripcion} fase={8} />
    </Pantalla>
  );
}

import { Pantalla } from '../../components/Pantalla';
import { Provisional } from '../../components/Provisional';
import { copy } from '../../copy/es-MX';

/** Pendientes de seguimiento humano (provisional): llega en P09. */
export function PendientesCoordinacion() {
  return (
    <Pantalla>
      <Provisional
        titulo={copy.provisional.coordinacion.titulo}
        descripcion={copy.provisional.coordinacion.descripcion}
        fase={9}
      />
    </Pantalla>
  );
}

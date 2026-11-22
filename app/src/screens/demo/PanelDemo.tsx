import { CuentaDemo } from '../../components/CuentaDemo';
import { EstadoServidor } from '../../components/EstadoServidor';
import { Pantalla } from '../../components/Pantalla';
import { Provisional } from '../../components/Provisional';
import { copy } from '../../copy/es-MX';

/** Panel de demo (provisional): por ahora, el estado del servidor; reloj, bitácora y reinicio llegan en P09. */
export function PanelDemo() {
  return (
    <Pantalla>
      <Provisional titulo={copy.provisional.demo.titulo} descripcion={copy.provisional.demo.descripcion} fase={9} />
      <EstadoServidor />
      <CuentaDemo />
    </Pantalla>
  );
}

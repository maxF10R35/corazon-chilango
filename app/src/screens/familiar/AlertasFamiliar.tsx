import { CuentaDemo } from '../../components/CuentaDemo';
import { Pantalla } from '../../components/Pantalla';
import { Provisional } from '../../components/Provisional';
import { copy } from '../../copy/es-MX';

/** B · Alertas (provisional): se completa en el paso C de P08. */
export function AlertasFamiliar() {
  return (
    <Pantalla>
      <Provisional titulo={copy.provisional.alertas.titulo} descripcion={copy.provisional.alertas.descripcion} fase={8} />
      <CuentaDemo />
    </Pantalla>
  );
}

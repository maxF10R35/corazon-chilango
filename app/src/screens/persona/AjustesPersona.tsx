import { CuentaDemo } from '../../components/CuentaDemo';
import { Pantalla } from '../../components/Pantalla';
import { Texto } from '../../components/Texto';
import { copy } from '../../copy/es-MX';

/** Ajustes de la persona mayor. Los permisos y la configuración con Cochi se agregan en el paso D. */
export function AjustesPersona() {
  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {copy.navegacion.ajustes}
      </Texto>
      <CuentaDemo />
    </Pantalla>
  );
}

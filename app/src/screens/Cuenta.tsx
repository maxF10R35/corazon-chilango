import { CuentaSesion } from '../components/CuentaSesion';
import { Pantalla } from '../components/Pantalla';
import { Texto } from '../components/Texto';
import { copy } from '../copy/es-MX';

/** Cuenta del familiar y de Coordinación: por ahora, solo cambiar de usuario de prueba. */
export function Cuenta() {
  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {copy.navegacion.cuenta}
      </Texto>
      <CuentaSesion />
    </Pantalla>
  );
}

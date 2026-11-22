import { BotonGrande } from '../../components/BotonGrande';
import { CuentaDemo } from '../../components/CuentaDemo';
import { Pantalla } from '../../components/Pantalla';
import { Texto } from '../../components/Texto';
import { copy } from '../../copy/es-MX';
import { usePersonaSeguida } from '../../state/personaSeguida';

/** Cuenta del familiar: cambiar de persona (si acompaña a varias) o de usuario de prueba. */
export function CuentaFamiliar() {
  const { varias, cambiar } = usePersonaSeguida();
  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {copy.navegacion.cuenta}
      </Texto>
      {varias && <BotonGrande texto={copy.familiar.cambiarPersona} variante="secundario" icono="account-switch-outline" onPress={cambiar} />}
      <CuentaDemo />
    </Pantalla>
  );
}

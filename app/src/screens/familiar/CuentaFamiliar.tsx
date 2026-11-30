import { BotonGrande } from '../../components/BotonGrande';
import { CuentaSesion } from '../../components/CuentaSesion';
import { Pantalla } from '../../components/Pantalla';
import { Texto } from '../../components/Texto';
import { copy } from '../../copy/es-MX';
import { useDemo } from '../../state/demo';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { CambiarPinFamiliar } from './CambiarPinFamiliar';
import { MiTelefonoFamiliar } from './MiTelefonoFamiliar';

/** Cuenta del familiar: cambiar de persona (si acompaña a varias) y salir. En modo real (P21), el principal también
 * puede ponerle un PIN nuevo a la persona si lo olvidó. */
export function CuentaFamiliar() {
  const { persona, varias, cambiar } = usePersonaSeguida();
  const { modo } = useDemo();
  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {copy.navegacion.cuenta}
      </Texto>
      {varias && <BotonGrande texto={copy.familiar.cambiarPersona} variante="secundario" icono="account-switch-outline" onPress={cambiar} />}
      {modo === 'real' && persona.principal && <CambiarPinFamiliar personaId={persona.persona_id} nombre={persona.nombre_pila} />}
      {modo === 'real' && <MiTelefonoFamiliar />}
      <CuentaSesion />
    </Pantalla>
  );
}

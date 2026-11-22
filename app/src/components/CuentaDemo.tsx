import { copy, formatear } from '../copy/es-MX';
import { useSesion } from '../state/sesion';
import { BotonGrande } from './BotonGrande';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

/** Usuario de prueba en uso y "Cambiar de usuario" (autenticación simulada). */
export function CuentaDemo() {
  const { usuario, salir } = useSesion();
  if (!usuario) return null;
  return (
    <Tarjeta>
      <Texto peso="negrita">{formatear(copy.cuenta.usuarioActual, { etiqueta: usuario.etiqueta })}</Texto>
      <BotonGrande
        texto={copy.cuenta.cambiarUsuario}
        ayuda={copy.cuenta.cambiarUsuarioAyuda}
        variante="secundario"
        icono="account-switch-outline"
        onPress={salir}
      />
    </Tarjeta>
  );
}

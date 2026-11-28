import { copy, formatear } from '../copy/es-MX';
import { useDemo } from '../state/demo';
import { useSesion } from '../state/sesion';
import { BotonGrande } from './BotonGrande';
import { useConfirmacion } from './Dialogo';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

/**
 * Quién usa la app y cómo salir. Demo: el usuario de prueba y «Cambiar de usuario» (autenticación simulada). Modo
 * real (P21, docs/04 §3 punto 1): «Entró como…» y «Cerrar sesión», con confirmación; después se pide de nuevo el PIN
 * (persona mayor) o el correo y la contraseña.
 */
export function CuentaSesion() {
  const { usuario, salir } = useSesion();
  const { modo } = useDemo();
  const { confirmar, dialogo } = useConfirmacion();
  if (!usuario) return null;
  if (modo !== 'real') {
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
  const t = copy.cuentas.cerrar;
  const mensaje = usuario.rol === 'persona_mayor' ? t.mensajePin : t.mensajeClave;
  return (
    <Tarjeta>
      <Texto peso="negrita">{formatear(t.entro, { etiqueta: usuario.etiqueta })}</Texto>
      <BotonGrande
        texto={t.boton}
        variante="secundario"
        icono="logout"
        onPress={async () => {
          if (await confirmar({ titulo: t.titulo, mensaje, confirmar: t.confirmar, cancelar: t.cancelar })) salir();
        }}
      />
      {dialogo}
    </Tarjeta>
  );
}

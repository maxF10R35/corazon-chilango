import { Share } from 'react-native';

import { APP_NAME, copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { BotonGrande } from './BotonGrande';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

const t = copy.cuentas.codigoInvitacion;

/** Un familiar recién agregado en modo real y su código (P23: `porCorreo` si también le llegó por correo). */
export type Invitado = { nombre: string; codigo: string; horas: number; porCorreo?: boolean };

/**
 * El código de invitación de un familiar recién agregado (P21, docs/04 §3 punto 1d). Se muestra una sola vez, a quien
 * lo agregó, con «Compartir» (las apps del teléfono: WhatsApp, mensajes…). La app no lo guarda.
 */
export function CodigoInvitacion({ nombre, codigo, horas, porCorreo = false }: Invitado) {
  const tema = useTema();
  return (
    <Tarjeta acento="primario">
      <Texto peso="negrita">{formatear(t.titulo, { nombre })}</Texto>
      <Texto
        tamano="titulo"
        peso="extra"
        selectable
        accessibilityLabel={codigo.split('').join(' ')}
        style={{ textAlign: 'center', letterSpacing: 4, paddingVertical: tema.espacios.s }}
      >
        {codigo}
      </Texto>
      <Texto color="textoSecundario">{formatear(t.vence, { horas })}</Texto>
      {porCorreo && <Texto color="textoSecundario">{formatear(t.porCorreo, { nombre })}</Texto>}
      <BotonGrande
        texto={t.compartir}
        icono="share-variant-outline"
        onPress={() => void Share.share({ message: formatear(t.mensaje, { app: APP_NAME, codigo }) }).catch(() => undefined)}
      />
    </Tarjeta>
  );
}

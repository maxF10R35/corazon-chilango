import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { APP_NAME, copy, formatear } from '../../copy/es-MX';
import type { RaizParams } from '../../navigation/tipos';
import { SE_ELIGE_SERVIDOR } from '../../state/servidor';

const t = copy.cuentas.bienvenida;

/**
 * Modo real (P21, docs/04 §3 punto 1a): la primera vez en el teléfono. «¿Quién va a registrarse?» con dos botones
 * grandes; abajo, para quien ya tiene cuenta o recibió un código de invitación.
 */
export function Bienvenida({ navigation }: NativeStackScreenProps<RaizParams, 'Bienvenida'>) {
  const e = copy.entrada;
  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto>{formatear(t.intro, { app: APP_NAME })}</Texto>
      <Tarjeta acento="primario">
        <BotonGrande
          texto={t.persona}
          ayuda={t.personaAyuda}
          icono="microphone-outline"
          onPress={() => navigation.navigate('RegistroPersona')}
        />
        <BotonGrande
          texto={t.cuidador}
          ayuda={t.cuidadorAyuda}
          variante="accion"
          icono="account-heart-outline"
          onPress={() => navigation.navigate('RegistroCuidador')}
        />
      </Tarjeta>
      <BotonGrande texto={t.yaTengo} variante="secundario" icono="login" onPress={() => navigation.navigate('EntrarCuenta')} />
      <BotonGrande texto={t.codigo} variante="secundario" icono="ticket-confirmation-outline" onPress={() => navigation.navigate('Invitacion')} />
      <BotonGrande
        texto={e.administracion}
        ayuda={e.administracionAyuda}
        variante="secundario"
        icono="shield-account-outline"
        onPress={() => navigation.navigate('EntrarAdministracion')}
      />
      {SE_ELIGE_SERVIDOR && (
        <BotonGrande
          texto={e.servidor.boton}
          etiqueta={formatear(e.servidor.botonEtiqueta, { url: api.url })}
          ayuda={e.servidor.ayuda}
          variante="secundario"
          icono="lan-connect"
          onPress={() => navigation.navigate('Servidor')}
        />
      )}
    </Pantalla>
  );
}

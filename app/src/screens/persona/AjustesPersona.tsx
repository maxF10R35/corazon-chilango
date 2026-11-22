import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { BotonGrande } from '../../components/BotonGrande';
import { CuentaDemo } from '../../components/CuentaDemo';
import { Pantalla } from '../../components/Pantalla';
import { Texto } from '../../components/Texto';
import { ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';
import type { PersonaMayorAreaParams } from '../../navigation/tipos';

/** Ajustes de la persona mayor (docs/04 §3, punto 6). Familiares, pausa, «Mis señales» y ficha llegan en P07. */
export function AjustesPersona() {
  const navegacion = useNavigation<NativeStackNavigationProp<PersonaMayorAreaParams>>();
  const a = copy.ajustes;
  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {a.titulo}
      </Texto>
      <BotonGrande
        texto={a.permisos}
        ayuda={a.permisosAyuda}
        icono="shield-check-outline"
        onPress={() => navegacion.navigate('Permisos')}
      />
      <BotonGrande
        texto={formatear(a.repasar, { asistente: ASSISTANT_NAME })}
        ayuda={formatear(a.repasarAyuda, { asistente: ASSISTANT_NAME })}
        variante="secundario"
        icono="robot-happy-outline"
        onPress={() => navegacion.navigate('Configuracion')}
      />
      <CuentaDemo />
    </Pantalla>
  );
}

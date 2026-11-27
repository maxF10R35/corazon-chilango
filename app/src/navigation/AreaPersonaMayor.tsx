import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View } from 'react-native';

import { api } from '../api/client';
import { Encabezado } from '../components/Encabezado';
import { Cargando, ErrorCarga } from '../components/EstadoCarga';
import { Pantalla } from '../components/Pantalla';
import { ASSISTANT_NAME, copy, formatear } from '../copy/es-MX';
import { ConfiguracionCochi } from '../screens/persona/ConfiguracionCochi';
import { ConversacionPersona } from '../screens/persona/ConversacionPersona';
import { MedicamentosPersona } from '../screens/persona/MedicamentosPersona';
import { FichaPersona } from '../screens/persona/FichaPersona';
import { PermisosPersona } from '../screens/persona/PermisosPersona';
import { SenalesPersona } from '../screens/persona/SenalesPersona';
import { ViajePersona } from '../screens/persona/ViajePersona';
import { useSesion } from '../state/sesion';
import { useCarga } from '../state/useCarga';
import { useTema } from '../theme/TemaContext';
import { PestanasPersonaMayor } from './Pestanas';
import type { PersonaMayorAreaParams } from './tipos';

const Area = createNativeStackNavigator<PersonaMayorAreaParams>();

/** Primer uso (`configuracion_pendiente`): abre la configuración con Cochi antes que todo (D13). */
export function AreaPersonaMayor() {
  const tema = useTema();
  const id = useSesion().usuario?.id ?? '';
  const { carga, recargar } = useCarga(() => api.persona(id), [id]);

  if (carga.estado !== 'ok') {
    return (
      <View style={{ flex: 1, backgroundColor: tema.colores.fondo }}>
        <Encabezado />
        <Pantalla>
          {carga.estado === 'cargando' ? <Cargando /> : <ErrorCarga error={carga.error} reintentar={recargar} />}
        </Pantalla>
      </View>
    );
  }
  return (
    <Area.Navigator
      initialRouteName={carga.datos.configuracion_pendiente ? 'Configuracion' : 'Pestanas'}
      screenOptions={{
        header: ({ navigation, back }) => <Encabezado alVolver={back ? navigation.goBack : undefined} />,
        contentStyle: { backgroundColor: tema.colores.fondo },
        animation: 'none',
      }}
    >
      <Area.Screen name="Pestanas" component={PestanasPersonaMayor} options={{ headerShown: false }} />
      <Area.Screen
        name="Conversacion"
        component={ConversacionPersona}
        options={{ title: formatear(copy.navegacion.conversacion, { asistente: ASSISTANT_NAME }) }}
      />
      <Area.Screen name="Permisos" component={PermisosPersona} options={{ title: copy.permisos.titulo }} />
      <Area.Screen name="Viaje" component={ViajePersona} options={{ title: copy.viaje.titulo }} />
      <Area.Screen name="Senales" component={SenalesPersona} options={{ title: copy.senales.titulo }} />
      <Area.Screen name="Ficha" component={FichaPersona} options={{ title: copy.ficha.titulo }} />
      <Area.Screen name="Medicamentos" component={MedicamentosPersona} options={{ title: copy.medicamentos.titulo }} />
      <Area.Screen
        name="Configuracion"
        component={ConfiguracionCochi}
        options={{ title: formatear(copy.configuracion.titulo, { asistente: ASSISTANT_NAME }) }}
      />
    </Area.Navigator>
  );
}

import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { Encabezado } from '../components/Encabezado';
import { copy } from '../copy/es-MX';
import { DetalleCoordinacion } from '../screens/coordinacion/DetalleCoordinacion';
import { useTema } from '../theme/TemaContext';
import { PestanasCoordinacion } from './Pestanas';
import type { CoordinacionAreaParams } from './tipos';

const Area = createNativeStackNavigator<CoordinacionAreaParams>();

/** Área de Coordinación (P09): Pendientes y Cuenta y, encima, el detalle de una alerta. */
export function AreaCoordinacion() {
  const tema = useTema();
  return (
    <Area.Navigator
      screenOptions={{
        header: ({ navigation, back }) => (
          <Encabezado conSOS={false} alVolver={back ? navigation.goBack : undefined} />
        ),
        contentStyle: { backgroundColor: tema.colores.fondo },
        animation: 'none',
      }}
    >
      <Area.Screen
        name="Pestanas"
        component={PestanasCoordinacion}
        options={{ headerShown: false }}
      />
      <Area.Screen
        name="DetalleAlerta"
        component={DetalleCoordinacion}
        options={{ title: copy.coordinacion.titulo }}
      />
    </Area.Navigator>
  );
}

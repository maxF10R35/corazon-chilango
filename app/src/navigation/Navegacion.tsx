import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useMemo } from 'react';

import { Encabezado } from '../components/Encabezado';
import { APP_NAME, copy } from '../copy/es-MX';
import { PanelDemo } from '../screens/demo/PanelDemo';
import { InicioSesion } from '../screens/entrada/InicioSesion';
import { SeleccionPerfil } from '../screens/entrada/SeleccionPerfil';
import { useSesion } from '../state/sesion';
import { useTema } from '../theme/TemaContext';
import { AreaPersonaMayor } from './AreaPersonaMayor';
import { AreaFamiliar } from './AreaFamiliar';
import { PestanasCoordinacion } from './Pestanas';
import { temaDeNavegacion } from './temaNavegacion';
import type { RaizParams } from './tipos';

const Raiz = createNativeStackNavigator<RaizParams>();

/**
 * Sin usuario: entrada (perfil → usuario de prueba). Con usuario: el área de su perfil. Al cambiar de usuario
 * la pila se reemplaza, así que "atrás" nunca regresa a la vista de otro perfil.
 */
export function Navegacion() {
  const tema = useTema();
  const { usuario } = useSesion();
  const temaNavegacion = useMemo(() => temaDeNavegacion(tema), [tema]);

  return (
    <NavigationContainer
      theme={temaNavegacion}
      documentTitle={{ formatter: (opciones, ruta) => `${opciones?.title ?? ruta?.name ?? ''} · ${APP_NAME}` }}
    >
      <Raiz.Navigator
        screenOptions={{
          header: () => <Encabezado />,
          contentStyle: { backgroundColor: tema.colores.fondo },
          animation: 'none',
        }}
      >
        {usuario === null ? (
          <>
            <Raiz.Screen name="Perfil" component={SeleccionPerfil} options={{ title: copy.navegacion.perfil }} />
            <Raiz.Screen name="InicioSesion" component={InicioSesion} options={{ title: copy.navegacion.entrar }} />
          </>
        ) : usuario.rol === 'persona_mayor' ? (
          <Raiz.Screen name="PersonaMayor" component={AreaPersonaMayor} options={{ headerShown: false }} />
        ) : usuario.rol === 'familiar' ? (
          <Raiz.Screen name="Familiar" component={AreaFamiliar} options={{ headerShown: false }} />
        ) : usuario.rol === 'coordinacion' ? (
          <Raiz.Screen name="Coordinacion" component={PestanasCoordinacion} options={{ headerShown: false }} />
        ) : (
          <Raiz.Screen
            name="Demo"
            component={PanelDemo}
            options={{ title: copy.navegacion.panel, header: () => <Encabezado conSOS={false} /> }}
          />
        )}
      </Raiz.Navigator>
    </NavigationContainer>
  );
}

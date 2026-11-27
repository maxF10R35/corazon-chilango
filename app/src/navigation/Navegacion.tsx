import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useMemo } from 'react';

import { Encabezado } from '../components/Encabezado';
import { APP_NAME, copy } from '../copy/es-MX';
import { Administracion } from '../screens/administracion/Administracion';
import { EntrarAdministracion } from '../screens/administracion/EntrarAdministracion';
import { PanelDemo } from '../screens/demo/PanelDemo';
import { InicioSesion } from '../screens/entrada/InicioSesion';
import { Servidor } from '../screens/entrada/Servidor';
import { SE_ELIGE_SERVIDOR } from '../state/servidor';
import { SeleccionPerfil } from '../screens/entrada/SeleccionPerfil';
import { useDemo } from '../state/demo';
import { useSesion } from '../state/sesion';
import { useTema } from '../theme/TemaContext';
import { AreaPersonaMayor } from './AreaPersonaMayor';
import { AreaFamiliar } from './AreaFamiliar';
import { AreaCoordinacion } from './AreaCoordinacion';
import { navegacionRaiz } from './raiz';
import { temaDeNavegacion } from './temaNavegacion';
import type { RaizParams } from './tipos';

const Raiz = createNativeStackNavigator<RaizParams>();

/**
 * Sin usuario: entrada (perfil → usuario de prueba). Con usuario: el área de su perfil. Encima de cualquiera, en
 * modo demo, el Panel de demo. Cada vez que alguien entra o sale (también desde el Panel) la navegación se arma de
 * nuevo (`generacion`): "atrás" nunca regresa a la vista de otra persona.
 */
export function Navegacion() {
  const tema = useTema();
  const { usuario, generacion } = useSesion();
  const { activo: modoDemo } = useDemo();
  const temaNavegacion = useMemo(() => temaDeNavegacion(tema), [tema]);

  return (
    <NavigationContainer
      key={generacion}
      ref={navegacionRaiz}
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
            {SE_ELIGE_SERVIDOR && (
              <Raiz.Screen name="Servidor" component={Servidor} options={{ title: copy.entrada.servidor.titulo }} />
            )}
            <Raiz.Screen
              name="EntrarAdministracion"
              component={EntrarAdministracion}
              options={{ title: copy.administracion.entrar.titulo, header: () => <Encabezado conSOS={false} /> }}
            />
            <Raiz.Screen
              name="Administracion"
              component={Administracion}
              options={{ title: copy.administracion.titulo, header: () => <Encabezado conSOS={false} /> }}
            />
          </>
        ) : usuario.rol === 'persona_mayor' ? (
          <Raiz.Screen name="PersonaMayor" component={AreaPersonaMayor} options={{ headerShown: false }} />
        ) : usuario.rol === 'familiar' ? (
          <Raiz.Screen name="Familiar" component={AreaFamiliar} options={{ headerShown: false }} />
        ) : (
          <Raiz.Screen name="Coordinacion" component={AreaCoordinacion} options={{ headerShown: false }} />
        )}
        {modoDemo && (
          <Raiz.Screen
            name="Panel"
            component={PanelDemo}
            options={{
              title: copy.navegacion.panel,
              header: ({ navigation }) => <Encabezado conSOS={false} alVolver={navigation.goBack} />,
            }}
          />
        )}
      </Raiz.Navigator>
    </NavigationContainer>
  );
}

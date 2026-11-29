import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect, useMemo, useRef } from 'react';

import { Encabezado } from '../components/Encabezado';
import { Cargando } from '../components/EstadoCarga';
import { Pantalla } from '../components/Pantalla';
import { Texto } from '../components/Texto';
import { APP_NAME, copy } from '../copy/es-MX';
import { Administracion } from '../screens/administracion/Administracion';
import { EntrarAdministracion } from '../screens/administracion/EntrarAdministracion';
import { AvisoPrivacidad } from '../screens/cuentas/AvisoPrivacidad';
import { Bienvenida } from '../screens/cuentas/Bienvenida';
import { EntrarCuenta } from '../screens/cuentas/EntrarCuenta';
import { Invitacion } from '../screens/cuentas/Invitacion';
import { RecuperarPin } from '../screens/cuentas/RecuperarPin';
import { RegistroCuidador } from '../screens/cuentas/RegistroCuidador';
import { RegistroPersona } from '../screens/cuentas/RegistroPersona';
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

/** P21: mientras se busca la sesión guardada en el teléfono. */
function Abriendo() {
  return (
    <Pantalla>
      <Texto tamano="subtitulo" peso="negrita" accessibilityLiveRegion="polite">
        {copy.cuentas.abriendo}
      </Texto>
      <Cargando />
    </Pantalla>
  );
}

/**
 * Sin usuario: entrada (demo: perfil → usuario de prueba; modo real, P21: bienvenida, registro o entrar). Con usuario:
 * el área de su perfil; en modo real, antes el aviso de privacidad si falta aceptarlo. Encima de cualquiera, en modo
 * demo, el Panel de demo. Cada vez que alguien entra o sale (también desde el Panel) la navegación se arma de nuevo
 * (`generacion`): "atrás" nunca regresa a la vista de otra persona.
 */
export function Navegacion() {
  const tema = useTema();
  const { usuario, generacion, avisoPendiente, restaurando, restaurar } = useSesion();
  const { activo: modoDemo, modo } = useDemo();
  const temaNavegacion = useMemo(() => temaDeNavegacion(tema), [tema]);
  const real = modo === 'real';

  // P21: en modo real, al abrir la app se busca la sesión guardada (una vez por servidor).
  const buscada = useRef(false);
  useEffect(() => {
    if (real && usuario === null && !buscada.current) {
      buscada.current = true;
      void restaurar();
    }
  }, [real, usuario, restaurar]);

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
        {restaurando ? (
          <Raiz.Screen name="Abriendo" component={Abriendo} options={{ title: copy.cuentas.abriendo }} />
        ) : usuario !== null && avisoPendiente ? (
          <Raiz.Screen name="AvisoPrivacidad" component={AvisoPrivacidad} options={{ title: copy.cuentas.aviso.titulo }} />
        ) : usuario === null ? (
          <>
            {real ? (
              <Raiz.Group
                screenOptions={{ header: ({ navigation, back }) => <Encabezado alVolver={back ? navigation.goBack : undefined} /> }}
              >
                <Raiz.Screen name="Bienvenida" component={Bienvenida} options={{ title: copy.cuentas.bienvenida.titulo }} />
                <Raiz.Screen name="RegistroPersona" component={RegistroPersona} options={{ title: copy.cuentas.registroPersona.titulo }} />
                <Raiz.Screen name="RegistroCuidador" component={RegistroCuidador} options={{ title: copy.cuentas.registroCuidador.titulo }} />
                <Raiz.Screen name="EntrarCuenta" component={EntrarCuenta} options={{ title: copy.cuentas.entrar.titulo }} />
                <Raiz.Screen name="Invitacion" component={Invitacion} options={{ title: copy.cuentas.invitacion.titulo }} />
                <Raiz.Screen name="RecuperarPin" component={RecuperarPin} options={{ title: copy.cuentas.recuperar.titulo }} />
              </Raiz.Group>
            ) : (
              <>
                <Raiz.Screen name="Perfil" component={SeleccionPerfil} options={{ title: copy.navegacion.perfil }} />
                <Raiz.Screen name="InicioSesion" component={InicioSesion} options={{ title: copy.navegacion.entrar }} />
              </>
            )}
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

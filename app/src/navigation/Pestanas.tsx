import { createBottomTabNavigator, type BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Encabezado } from '../components/Encabezado';
import { Icono, type NombreIcono } from '../components/Icono';
import { copy } from '../copy/es-MX';
import { Cuenta } from '../screens/Cuenta';
import { PendientesCoordinacion } from '../screens/coordinacion/PendientesCoordinacion';
import { SeguimientoFamiliar } from '../screens/familiar/SeguimientoFamiliar';
import { AjustesPersona } from '../screens/persona/AjustesPersona';
import { MiFamiliaPersona } from '../screens/persona/MiFamiliaPersona';
import { PlaticarPersona } from '../screens/persona/PlaticarPersona';
import { useTema } from '../theme/TemaContext';
import type { CoordinacionParams, FamiliarParams, PersonaMayorParams } from './tipos';

/** Pestañas grandes: objetivo táctil del tema, texto e ícono, y la pestaña activa con fondo y negritas. */
function useOpcionesPestanas(conSOS: boolean): BottomTabNavigationOptions {
  const tema = useTema();
  const margenes = useSafeAreaInsets();
  return {
    header: () => <Encabezado conSOS={conSOS} />,
    tabBarActiveTintColor: tema.colores.primario,
    tabBarInactiveTintColor: tema.colores.textoSecundario,
    tabBarActiveBackgroundColor: tema.colores.primarioSuave,
    tabBarStyle: {
      height: tema.tactil + tema.espacios.m + margenes.bottom,
      paddingBottom: margenes.bottom,
      borderTopWidth: tema.bordes.grueso,
      borderTopColor: tema.colores.bordeFuerte,
      backgroundColor: tema.colores.superficie,
    },
    tabBarItemStyle: { minHeight: tema.tactil, borderRadius: tema.bordes.radio, margin: tema.espacios.xs },
    tabBarLabelStyle: { fontFamily: tema.fuentes.negrita, fontSize: tema.tamanos.chico },
    sceneStyle: { backgroundColor: tema.colores.fondo },
  };
}

const icono =
  (nombre: NombreIcono) =>
  ({ color, size }: { color: string; size: number }) => <Icono nombre={nombre} tamano={size} color={color} />;

const PersonaMayor = createBottomTabNavigator<PersonaMayorParams>();

export function PestanasPersonaMayor() {
  const opciones = useOpcionesPestanas(true);
  return (
    <PersonaMayor.Navigator screenOptions={opciones}>
      <PersonaMayor.Screen
        name="Platicar"
        component={PlaticarPersona}
        options={{ title: copy.navegacion.platicar, tabBarAccessibilityLabel: copy.navegacion.platicar, tabBarIcon: icono('chat-processing-outline') }}
      />
      <PersonaMayor.Screen
        name="MiFamilia"
        component={MiFamiliaPersona}
        options={{ title: copy.navegacion.miFamilia, tabBarAccessibilityLabel: copy.navegacion.miFamilia, tabBarIcon: icono('account-group-outline') }}
      />
      <PersonaMayor.Screen
        name="Ajustes"
        component={AjustesPersona}
        options={{ title: copy.navegacion.ajustes, tabBarAccessibilityLabel: copy.navegacion.ajustes, tabBarIcon: icono('cog-outline') }}
      />
    </PersonaMayor.Navigator>
  );
}

const Familiar = createBottomTabNavigator<FamiliarParams>();

export function PestanasFamiliar() {
  const opciones = useOpcionesPestanas(false);
  return (
    <Familiar.Navigator screenOptions={opciones}>
      <Familiar.Screen
        name="Seguimiento"
        component={SeguimientoFamiliar}
        options={{ title: copy.navegacion.seguimiento, tabBarAccessibilityLabel: copy.navegacion.seguimiento, tabBarIcon: icono('bell-outline') }}
      />
      <Familiar.Screen
        name="Cuenta"
        component={Cuenta}
        options={{ title: copy.navegacion.cuenta, tabBarAccessibilityLabel: copy.navegacion.cuenta, tabBarIcon: icono('account-circle-outline') }}
      />
    </Familiar.Navigator>
  );
}

const Coordinacion = createBottomTabNavigator<CoordinacionParams>();

export function PestanasCoordinacion() {
  const opciones = useOpcionesPestanas(false);
  return (
    <Coordinacion.Navigator screenOptions={opciones}>
      <Coordinacion.Screen
        name="Pendientes"
        component={PendientesCoordinacion}
        options={{ title: copy.navegacion.pendientes, tabBarAccessibilityLabel: copy.navegacion.pendientes, tabBarIcon: icono('clipboard-list-outline') }}
      />
      <Coordinacion.Screen
        name="Cuenta"
        component={Cuenta}
        options={{ title: copy.navegacion.cuenta, tabBarAccessibilityLabel: copy.navegacion.cuenta, tabBarIcon: icono('account-circle-outline') }}
      />
    </Coordinacion.Navigator>
  );
}

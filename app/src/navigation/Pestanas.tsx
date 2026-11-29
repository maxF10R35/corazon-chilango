import { createBottomTabNavigator, type BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Encabezado } from '../components/Encabezado';
import { Icono, type NombreIcono } from '../components/Icono';
import { Texto } from '../components/Texto';
import { copy } from '../copy/es-MX';
import { Cuenta } from '../screens/Cuenta';
import { PendientesCoordinacion } from '../screens/coordinacion/PendientesCoordinacion';
import { AlertasFamiliar } from '../screens/familiar/AlertasFamiliar';
import { ContactosFamiliar } from '../screens/familiar/ContactosFamiliar';
import { CuentaFamiliar } from '../screens/familiar/CuentaFamiliar';
import { PanelFamiliar } from '../screens/familiar/PanelFamiliar';
import { usePersonaSeguida } from '../state/personaSeguida';
import { AjustesPersona } from '../screens/persona/AjustesPersona';
import { MiFamiliaPersona } from '../screens/persona/MiFamiliaPersona';
import { PlaticarPersona } from '../screens/persona/PlaticarPersona';
import { useAvisosPush } from '../recordatorios/avisosPush';
import { useTema } from '../theme/TemaContext';
import type { CoordinacionAreaParams, CoordinacionParams, FamiliarAreaParams, FamiliarParams, PersonaMayorParams } from './tipos';

/**
 * La pestaña activa no se distingue solo por el color (WCAG 1.4.1; revisión de accesibilidad de P10): además del
 * fondo, su nombre va en letra más gruesa y lleva una barra oscura debajo.
 */
function EtiquetaPestana({ focused, color, children }: { focused: boolean; color: string; children: string }) {
  const tema = useTema();
  return (
    <View style={{ alignItems: 'center', gap: 2 }} testID={focused ? 'pestana-activa' : undefined}>
      <Texto tamano="chico" peso={focused ? 'extra' : 'regular'} style={{ color }}>
        {children}
      </Texto>
      <View
        testID={focused ? `pestana-activa-${children}` : undefined}
        style={{ height: 4, width: 32, borderRadius: 2, backgroundColor: focused ? tema.colores.bordeFuerte : 'transparent' }}
      />
    </View>
  );
}

/** Pestañas grandes: objetivo táctil del tema, texto e ícono; la activa con fondo, letra más gruesa y una barra. */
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
    tabBarLabel: props => <EtiquetaPestana {...props} />,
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

/** Familiar (P08): Alertas para todos; Panel (antes Resumen, P19) y Contactos solo para el principal (docs/03). */
export function PestanasFamiliar() {
  const opciones = useOpcionesPestanas(false);
  const { persona } = usePersonaSeguida();
  const navegacion = useNavigation<NativeStackNavigationProp<FamiliarAreaParams>>();
  useAvisosPush(() => navegacion.navigate('Pestanas', { screen: 'Alertas' })); // P23: modo real, avisos push
  return (
    <Familiar.Navigator screenOptions={opciones}>
      <Familiar.Screen
        name="Alertas"
        component={AlertasFamiliar}
        options={{ title: copy.navegacion.alertas, tabBarAccessibilityLabel: copy.navegacion.alertas, tabBarIcon: icono('bell-outline') }}
      />
      {persona.principal && (
        <>
          <Familiar.Screen
            name="PanelFamiliar"
            component={PanelFamiliar}
            options={{ title: copy.navegacion.panelFamiliar, tabBarAccessibilityLabel: copy.navegacion.panelFamiliar, tabBarIcon: icono('chart-box-outline') }}
          />
          <Familiar.Screen
            name="Contactos"
            component={ContactosFamiliar}
            options={{ title: copy.navegacion.contactos, tabBarAccessibilityLabel: copy.navegacion.contactos, tabBarIcon: icono('account-group-outline') }}
          />
        </>
      )}
      <Familiar.Screen
        name="Cuenta"
        component={CuentaFamiliar}
        options={{ title: copy.navegacion.cuenta, tabBarAccessibilityLabel: copy.navegacion.cuenta, tabBarIcon: icono('account-circle-outline') }}
      />
    </Familiar.Navigator>
  );
}

const Coordinacion = createBottomTabNavigator<CoordinacionParams>();

export function PestanasCoordinacion() {
  const opciones = useOpcionesPestanas(false);
  const navegacion = useNavigation<NativeStackNavigationProp<CoordinacionAreaParams>>();
  useAvisosPush(() => navegacion.navigate('Pestanas', { screen: 'Pendientes' })); // P23: modo real, avisos push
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

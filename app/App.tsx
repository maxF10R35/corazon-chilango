import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Encabezado } from './src/components/Encabezado';
import { EstadoApiScreen } from './src/screens/EstadoApiScreen';
import { ProveedorSesion } from './src/state/sesion';
import { useTema } from './src/theme/TemaContext';

function Contenido() {
  const tema = useTema();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tema.colores.superficie }}>
      <Encabezado />
      <View style={{ flex: 1, backgroundColor: tema.colores.fondo }}>
        <EstadoApiScreen />
      </View>
      <StatusBar style="dark" />
    </SafeAreaView>
  );
}

export default function App() {
  const [fuentesListas] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  if (!fuentesListas) return null;
  return (
    <SafeAreaProvider>
      <ProveedorSesion>
        <Contenido />
      </ProveedorSesion>
    </SafeAreaProvider>
  );
}

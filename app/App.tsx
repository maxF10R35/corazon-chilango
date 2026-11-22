import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Navegacion } from './src/navigation/Navegacion';
import { ProveedorSesion } from './src/state/sesion';

export default function App() {
  const [fuentesListas] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  if (!fuentesListas) return null;
  return (
    <SafeAreaProvider>
      <ProveedorSesion>
        <Navegacion />
        <StatusBar style="dark" />
      </ProveedorSesion>
    </SafeAreaProvider>
  );
}

import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Navegacion } from './src/navigation/Navegacion';
import { ProveedorDemo } from './src/state/demo';
import { ProveedorSesion } from './src/state/sesion';
import { prepararVoz } from './src/voz/voz';

export default function App() {
  const [fuentesListas] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  useEffect(() => {
    void prepararVoz();
  }, []);
  if (!fuentesListas) return null;
  return (
    <SafeAreaProvider>
      <ProveedorSesion>
        <ProveedorDemo>
          <Navegacion />
          <StatusBar style="dark" />
        </ProveedorDemo>
      </ProveedorSesion>
    </SafeAreaProvider>
  );
}

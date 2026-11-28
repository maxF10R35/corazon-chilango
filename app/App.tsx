import {
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/nunito';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Navegacion } from './src/navigation/Navegacion';
import { ProveedorDemo } from './src/state/demo';
import { cargarServidor } from './src/state/servidor';
import { ProveedorSesion } from './src/state/sesion';
import { configurarAvisos } from './src/recordatorios/avisos';
import { prepararVoz } from './src/voz/voz';

export default function App() {
  const [fuentesListas] = useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold });
  const [servidorListo, setServidorListo] = useState(false);
  useEffect(() => {
    configurarAvisos(); // P19: los avisos de medicamentos se ven también con la app abierta
    // Primero la dirección guardada del servidor (P17); luego todo lo que habla con la API.
    void cargarServidor().then(() => {
      setServidorListo(true);
      void prepararVoz();
    });
  }, []);
  if (!fuentesListas || !servidorListo) return null;
  return (
    <SafeAreaProvider>
      {/* P20 (#43): con Android de orilla a orilla la pantalla ya no se encoge sola cuando sube el teclado. */}
      <KeyboardProvider>
        <ProveedorSesion>
          <ProveedorDemo>
            <Navegacion />
            <StatusBar style="dark" />
          </ProveedorDemo>
        </ProveedorSesion>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}

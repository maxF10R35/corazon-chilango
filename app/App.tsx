import { StatusBar } from 'expo-status-bar';

import { EstadoApiScreen } from './src/screens/EstadoApiScreen';

export default function App() {
  return (
    <>
      <EstadoApiScreen />
      <StatusBar style="dark" />
    </>
  );
}

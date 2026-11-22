import { View } from 'react-native';

import { useTema } from '../theme/TemaContext';
import { Texto } from './Texto';

/** Avatar con iniciales en lugar de foto (docs/04 §2: sin fotos realistas). */
export function Avatar({ nombre }: { nombre: string }) {
  const tema = useTema();
  const iniciales = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase())
    .join('');
  const tamano = tema.tactil;
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        width: tamano,
        height: tamano,
        borderRadius: tamano / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tema.colores.primarioSuave,
        borderWidth: tema.bordes.grueso,
        borderColor: tema.colores.primario,
      }}
    >
      <Texto tamano="subtitulo" peso="extra">
        {iniciales}
      </Texto>
    </View>
  );
}

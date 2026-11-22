import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APP_NAME, copy } from '../copy/es-MX';
import { useSesion } from '../state/sesion';
import { useTema } from '../theme/TemaContext';
import { BotonSOS } from './BotonSOS';
import { Icono } from './Icono';
import { Texto } from './Texto';

/** Encabezado con el nombre de la app, el alto contraste y, en las vistas de la persona mayor, el SOS. */
export function Encabezado({ conSOS = true }: { conSOS?: boolean }) {
  const tema = useTema();
  const { altoContraste, alternarContraste } = useSesion();
  const margenes = useSafeAreaInsets();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: tema.espacios.s,
        paddingHorizontal: tema.espacios.m,
        paddingTop: margenes.top + tema.espacios.s,
        paddingBottom: tema.espacios.s,
        backgroundColor: tema.colores.superficie,
        borderBottomWidth: tema.bordes.grueso,
        borderBottomColor: tema.colores.bordeFuerte,
      }}
    >
      <Icono nombre="heart-pulse" tamano={tema.tamanos.titulo} color={tema.colores.primario} />
      <Texto tamano="subtitulo" peso="extra" color="primario" accessibilityRole="header" style={{ flex: 1 }}>
        {APP_NAME}
      </Texto>
      <Pressable
        onPress={alternarContraste}
        accessibilityRole="switch"
        accessibilityLabel={copy.encabezado.altoContraste}
        accessibilityState={{ checked: altoContraste }}
        style={{
          width: tema.tactil,
          height: tema.tactil,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: tema.bordes.grueso,
          borderColor: tema.colores.bordeFuerte,
          borderRadius: tema.bordes.radio,
          backgroundColor: altoContraste ? tema.colores.texto : tema.colores.superficie,
        }}
      >
        <Icono
          nombre="circle-half-full"
          tamano={tema.tamanos.subtitulo}
          color={altoContraste ? tema.colores.superficie : tema.colores.texto}
        />
      </Pressable>
      {conSOS && <BotonSOS compacto />}
    </View>
  );
}

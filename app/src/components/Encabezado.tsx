import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { APP_NAME, copy, formatear } from '../copy/es-MX';
import { fechaConDia } from '../copy/fechas';
import { abrirPanel } from '../navigation/raiz';
import { useDemo } from '../state/demo';
import { useSesion } from '../state/sesion';
import { useTema } from '../theme/TemaContext';
import { BotonSOS } from './BotonSOS';
import { Icono } from './Icono';
import { Texto } from './Texto';

/** Encabezado con el nombre de la app, el alto contraste y, en las vistas de la persona mayor, el SOS.
 * Con `alVolver` muestra el botón para regresar a la pantalla anterior. En modo demo, una franja de una línea con
 * la hora del reloj simulado, que abre el Panel de demo (acceso discreto, del tamaño de un botón). */
export function Encabezado({ conSOS = true, alVolver }: { conSOS?: boolean; alVolver?: () => void }) {
  const tema = useTema();
  const { altoContraste, alternarContraste } = useSesion();
  const demo = useDemo();
  const margenes = useSafeAreaInsets();
  const hora = demo.activo && demo.ahora ? fechaConDia(demo.ahora) : null;
  return (
    <View
      style={{
        gap: tema.espacios.xs,
        paddingHorizontal: tema.espacios.m,
        paddingTop: margenes.top + tema.espacios.s,
        paddingBottom: tema.espacios.s,
        backgroundColor: tema.colores.superficie,
        borderBottomWidth: tema.bordes.grueso,
        borderBottomColor: tema.colores.bordeFuerte,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}>
        {alVolver ? (
          <Pressable
            onPress={alVolver}
            accessibilityRole="button"
            accessibilityLabel={copy.ajustes.volver}
            style={{
              width: tema.tactil,
              height: tema.tactil,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: tema.bordes.grueso,
              borderColor: tema.colores.bordeFuerte,
              borderRadius: tema.bordes.radio,
            }}
          >
            <Icono nombre="arrow-left" tamano={tema.tamanos.subtitulo} color={tema.colores.texto} />
          </Pressable>
        ) : (
          <Icono nombre="heart-pulse" tamano={tema.tamanos.titulo} color={tema.colores.primario} />
        )}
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
      {hora && (
        <Pressable
          onPress={abrirPanel}
          accessibilityRole="button"
          accessibilityLabel={formatear(copy.horaDemo.abrir, { hora })}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: tema.espacios.xs,
            minHeight: tema.tactil,
            paddingHorizontal: tema.espacios.s,
            borderWidth: tema.bordes.delgado,
            borderColor: tema.colores.borde,
            borderRadius: tema.bordes.radioChico,
            backgroundColor: tema.colores.fondo,
          }}
        >
          <Icono nombre="clock-outline" tamano={tema.tamanos.chico} color={tema.colores.textoSecundario} />
          <Texto tamano="chico" peso="negrita" color="textoSecundario" style={{ flex: 1 }}>
            {formatear(copy.horaDemo.etiqueta, { hora })}
          </Texto>
          <Icono nombre="tune-variant" tamano={tema.tamanos.chico} color={tema.colores.textoSecundario} />
        </Pressable>
      )}
    </View>
  );
}

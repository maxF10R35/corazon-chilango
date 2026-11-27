import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { View } from 'react-native';

import type { Rol } from '../../api/client';
import { BotonGrande, type Variante } from '../../components/BotonGrande';
import { Chip } from '../../components/Chip';
import { Icono, type NombreIcono } from '../../components/Icono';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { abrirPanel } from '../../navigation/raiz';
import type { RaizParams } from '../../navigation/tipos';
import { api } from '../../api/client';
import { useDemo } from '../../state/demo';
import { SE_ELIGE_SERVIDOR } from '../../state/servidor';
import { useTema } from '../../theme/TemaContext';

const PERFILES: { rol: Exclude<Rol, 'demo'>; icono: NombreIcono; variante: Variante }[] = [
  { rol: 'persona_mayor', icono: 'microphone-outline', variante: 'principal' },
  { rol: 'familiar', icono: 'account-heart-outline', variante: 'accion' },
  { rol: 'coordinacion', icono: 'account-supervisor-outline', variante: 'principal' },
];

/** Paso 1 de 2 (docs/04 §3, punto 2): quién va a usar la app. En modo demo, el Panel queda al final, discreto. */
export function SeleccionPerfil({ navigation }: NativeStackScreenProps<RaizParams, 'Perfil'>) {
  const tema = useTema();
  const { activo: modoDemo } = useDemo();
  const t = copy.entrada;
  return (
    <Pantalla>
      <Chip texto={t.pasoPerfil} icono="account-outline" tono="primario" />
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.tituloPerfil}
      </Texto>
      <Texto>{t.subtituloPerfil}</Texto>

      {PERFILES.map(({ rol, icono, variante }) => {
        const perfil = t.perfiles[rol];
        return (
          <Tarjeta key={rol} acento="primario">
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tema.espacios.s }}>
              <Icono nombre={icono} tamano={tema.tamanos.titulo} color={tema.colores.primario} />
              <Chip texto={perfil.marca} icono="tag-outline" />
            </View>
            <Texto tamano="subtitulo" peso="extra">
              {perfil.titulo}
            </Texto>
            <Texto color="textoSecundario">{perfil.descripcion}</Texto>
            <BotonGrande
              texto={t.elegir}
              etiqueta={formatear(t.etiquetaElegir, { perfil: perfil.titulo })}
              variante={variante}
              icono="arrow-right"
              onPress={() => navigation.navigate('InicioSesion', { perfil: rol })}
            />
          </Tarjeta>
        );
      })}

      <Tarjeta acento="borde">
        <Texto>{t.notaPerfil}</Texto>
      </Tarjeta>
      {modoDemo && (
        <BotonGrande texto={t.panelDemo} ayuda={t.panelDemoAyuda} variante="secundario" icono="tune-variant" onPress={abrirPanel} />
      )}
      <BotonGrande
        texto={t.administracion}
        ayuda={t.administracionAyuda}
        variante="secundario"
        icono="shield-account-outline"
        onPress={() => navigation.navigate('EntrarAdministracion')}
      />
      {SE_ELIGE_SERVIDOR && (
        <BotonGrande
          texto={t.servidor.boton}
          etiqueta={formatear(t.servidor.botonEtiqueta, { url: api.url })}
          ayuda={t.servidor.ayuda}
          variante="secundario"
          icono="lan-connect"
          onPress={() => navigation.navigate('Servidor')}
        />
      )}
    </Pantalla>
  );
}

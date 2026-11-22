import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { View } from 'react-native';

import { api } from '../../api/client';
import { BotonEscuchar } from '../../components/BotonEscuchar';
import { BotonGrande } from '../../components/BotonGrande';
import { Chip } from '../../components/Chip';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Icono } from '../../components/Icono';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { APP_NAME, copy, formatear } from '../../copy/es-MX';
import type { RaizParams } from '../../navigation/tipos';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';

/**
 * Paso 2 de 2 (docs/04 §3, punto 1). Autenticación simulada: el teléfono +52 es solo de muestra y se entra
 * eligiendo un usuario de prueba del perfil elegido (GET /demo/usuarios). Sin SMS ni cuentas de terceros.
 */
export function InicioSesion({ navigation, route }: NativeStackScreenProps<RaizParams, 'InicioSesion'>) {
  const tema = useTema();
  const { entrar } = useSesion();
  const { carga, recargar } = useCarga(api.usuarios);
  const t = copy.entrada;
  const { perfil } = route.params;

  return (
    <Pantalla>
      <Chip texto={t.pasoEntrar} icono="login" tono="primario" />
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {formatear(t.tituloEntrar, { app: APP_NAME })}
      </Texto>
      <Texto tamano="subtitulo" peso="negrita" color="primario">
        {t.perfiles[perfil].titulo}
      </Texto>
      <BotonEscuchar texto={t.ayuda} tema={t.temaAyuda} />

      <Tarjeta>
        <Texto peso="negrita">{t.telefono}</Texto>
        <View
          accessible
          accessibilityLabel={formatear(t.telefonoLector, { telefono: t.telefono, ejemplo: t.telefonoEjemplo, nota: t.telefonoNota })}
          style={{
            minHeight: tema.tactil,
            justifyContent: 'center',
            paddingHorizontal: tema.espacios.m,
            borderWidth: tema.bordes.grueso,
            borderColor: tema.colores.borde,
            borderRadius: tema.bordes.radio,
            backgroundColor: tema.colores.neutro,
          }}
        >
          <Texto tamano="subtitulo" peso="negrita" color="textoSecundario">
            {t.telefonoEjemplo}
          </Texto>
        </View>
        <Texto tamano="chico" color="textoSecundario">
          {t.telefonoNota}
        </Texto>
      </Tarjeta>

      <Tarjeta acento="accionBorde" style={{ backgroundColor: tema.colores.accionSuave }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}>
          <Icono nombre="shield-account-outline" tamano={tema.tamanos.titulo} color={tema.colores.texto} />
          <Texto peso="extra" style={{ flexShrink: 1 }}>
            {t.simulado}
          </Texto>
        </View>
        <Texto>{t.simuladoDetalle}</Texto>
      </Tarjeta>

      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {t.elegirUsuario}
      </Texto>
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' &&
        (() => {
          const usuarios = carga.datos.filter(u => u.rol === perfil);
          if (usuarios.length === 0) return <Texto>{t.sinUsuarios}</Texto>;
          return usuarios.map(usuario => (
            <BotonGrande
              key={usuario.id}
              texto={usuario.etiqueta}
              etiqueta={formatear(t.entrarComo, { etiqueta: usuario.etiqueta })}
              variante="accion"
              icono="account-circle-outline"
              onPress={() => entrar(usuario)}
            />
          ));
        })()}

      <BotonGrande texto={t.cambiarPerfil} variante="secundario" icono="arrow-left" onPress={() => navigation.goBack()} />
    </Pantalla>
  );
}

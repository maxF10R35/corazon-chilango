import { useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';

import { APP_NAME, copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { BotonGrande } from './BotonGrande';
import { Icono } from './Icono';
import { Texto } from './Texto';

export const NUMERO_EMERGENCIAS = 'tel:911';

/**
 * SOS (CLAUDE.md §3, regla 6): abre el marcador del teléfono con el 911 y muestra que la app no monitorea la
 * llamada. El marcador no llama solo: la persona confirma la llamada en su teléfono.
 */
export function BotonSOS({ compacto = false }: { compacto?: boolean }) {
  const tema = useTema();
  const [aviso, setAviso] = useState(false);
  const [sinMarcador, setSinMarcador] = useState(false);
  const textos = copy.sos;

  const abrirMarcador = () => {
    setAviso(true);
    setSinMarcador(false);
    Linking.openURL(NUMERO_EMERGENCIAS).catch(() => setSinMarcador(true));
  };

  return (
    <>
      {compacto ? (
        <Pressable
          onPress={abrirMarcador}
          accessibilityRole="button"
          accessibilityLabel={textos.etiqueta}
          style={({ pressed }) => [
            estilos.compacto,
            {
              minHeight: tema.tactil,
              minWidth: tema.tactil * 1.6,
              backgroundColor: tema.colores.sos,
              borderColor: tema.colores.bordeFuerte,
              borderWidth: tema.bordes.grueso,
              borderRadius: tema.bordes.radio,
              boxShadow: pressed ? undefined : tema.sombra,
            },
          ]}
        >
          <Icono nombre="phone" tamano={tema.tamanos.base} color={tema.colores.sobreSos} />
          <Texto peso="extra" color="sobreSos">
            {textos.boton}
          </Texto>
        </Pressable>
      ) : (
        <BotonGrande texto={textos.boton} etiqueta={textos.etiqueta} variante="sos" icono="phone" onPress={abrirMarcador} />
      )}

      <Modal visible={aviso} transparent animationType="none" onRequestClose={() => setAviso(false)}>
        <View style={[estilos.fondo, { padding: tema.espacios.l }]}>
          <View
            accessibilityViewIsModal
            style={{
              backgroundColor: tema.colores.superficie,
              borderColor: tema.colores.sos,
              borderWidth: tema.bordes.grueso,
              borderRadius: tema.bordes.radio,
              padding: tema.espacios.l,
              gap: tema.espacios.m,
              boxShadow: tema.sombra,
            }}
          >
            <Texto tamano="titulo" peso="extra" accessibilityRole="header">
              {textos.titulo}
            </Texto>
            <Texto peso="negrita">{formatear(textos.aviso, { app: APP_NAME })}</Texto>
            <Texto>{textos.numero}</Texto>
            {sinMarcador && <Texto>{textos.sinMarcador}</Texto>}
            <BotonGrande texto={copy.comun.entendido} onPress={() => setAviso(false)} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const estilos = StyleSheet.create({
  compacto: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  fondo: { flex: 1, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' },
});

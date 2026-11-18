import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { api, type Salud } from '../api/client';
import { APP_NAME, copy, formatear } from '../copy/es-MX';
import { TACTIL_MINIMO, bordes, colores, espacios, tipografia } from '../theme';

type Estado = { tipo: 'consultando' } | { tipo: 'ok'; salud: Salud } | { tipo: 'error' };

const textos = copy.estadoApi;

/** Pantalla temporal de la fase 1: comprueba que la app llega a GET /health. */
export function EstadoApiScreen() {
  const [estado, setEstado] = useState<Estado>({ tipo: 'consultando' });

  const consultar = useCallback(async () => {
    setEstado({ tipo: 'consultando' });
    try {
      setEstado({ tipo: 'ok', salud: await api.salud() });
    } catch {
      setEstado({ tipo: 'error' });
    }
  }, []);

  useEffect(() => {
    void consultar();
  }, [consultar]);

  return (
    <ScrollView style={estilos.raiz} contentContainerStyle={estilos.contenido}>
      <Text style={estilos.marca} accessibilityRole="header">
        {APP_NAME}
      </Text>
      <Text style={estilos.titulo}>{textos.titulo}</Text>
      <Text style={estilos.subtitulo}>{textos.subtitulo}</Text>

      <View style={estilos.tarjeta} accessibilityLiveRegion="polite">
        <IndicadorEstado estado={estado} />
        {estado.tipo === 'ok' && (
          <Text style={estilos.detalle}>{formatear(textos.modo, { modo: estado.salud.modo })}</Text>
        )}
        {estado.tipo === 'error' && (
          <Text style={estilos.detalle}>{formatear(textos.detalleError, { url: api.url })}</Text>
        )}
        <Text style={estilos.detalle}>{formatear(textos.servidor, { url: api.url })}</Text>
      </View>

      <Pressable
        onPress={consultar}
        disabled={estado.tipo === 'consultando'}
        accessibilityRole="button"
        accessibilityLabel={textos.reintentar}
        accessibilityHint={textos.reintentarAyuda}
        style={({ pressed }) => [estilos.boton, pressed && estilos.botonPresionado]}
      >
        <Text style={estilos.botonTexto}>{textos.reintentar}</Text>
      </Pressable>
    </ScrollView>
  );
}

/** Estado con texto + símbolo, nunca solo color (CLAUDE.md §3, regla 9). */
function IndicadorEstado({ estado }: { estado: Estado }) {
  const { simbolo, texto, color } =
    estado.tipo === 'ok'
      ? { simbolo: '✓', texto: formatear(textos.ok, { status: estado.salud.status }), color: colores.terciario }
      : estado.tipo === 'error'
        ? { simbolo: '✕', texto: textos.error, color: colores.sos }
        : { simbolo: '…', texto: textos.consultando, color: colores.textoSecundario };

  return (
    <View style={estilos.indicador} accessible accessibilityLabel={texto}>
      <Text style={[estilos.simbolo, { color }]} importantForAccessibility="no">
        {simbolo}
      </Text>
      <Text style={[estilos.estadoTexto, { color }]}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: colores.fondo },
  contenido: { padding: espacios.l, paddingTop: espacios.xl, gap: espacios.m },
  marca: {
    fontSize: tipografia.subtitulo,
    lineHeight: tipografia.lineHeight(tipografia.subtitulo),
    fontWeight: '700',
    color: colores.primario,
  },
  titulo: {
    fontSize: tipografia.titulo,
    lineHeight: tipografia.lineHeight(tipografia.titulo),
    fontWeight: '700',
    color: colores.texto,
  },
  subtitulo: {
    fontSize: tipografia.base,
    lineHeight: tipografia.lineHeight(tipografia.base),
    color: colores.textoSecundario,
  },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderWidth: bordes.grueso,
    borderColor: colores.primario,
    borderRadius: bordes.radio,
    padding: espacios.m,
    gap: espacios.s,
  },
  indicador: { flexDirection: 'row', alignItems: 'center', gap: espacios.s },
  simbolo: { fontSize: tipografia.titulo, fontWeight: '700' },
  estadoTexto: {
    fontSize: tipografia.subtitulo,
    lineHeight: tipografia.lineHeight(tipografia.subtitulo),
    fontWeight: '700',
    flexShrink: 1,
  },
  detalle: {
    fontSize: tipografia.base,
    lineHeight: tipografia.lineHeight(tipografia.base),
    color: colores.texto,
  },
  boton: {
    minHeight: TACTIL_MINIMO,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: espacios.l,
    backgroundColor: colores.accion,
    borderWidth: 2,
    borderColor: colores.accionBorde,
    borderRadius: bordes.radio,
  },
  botonPresionado: { opacity: 0.85 },
  botonTexto: {
    fontSize: tipografia.base,
    lineHeight: tipografia.lineHeight(tipografia.base),
    fontWeight: '700',
    color: colores.sobreAccion,
  },
});

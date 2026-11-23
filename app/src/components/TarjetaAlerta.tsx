import { Pressable, View } from 'react-native';

import type { VistaAlerta } from '../api/client';
import { copy, formatear } from '../copy/es-MX';
import { fechaHora } from '../copy/fechas';
import { esInminente, motivoDe, nivelDe, responsableDe, seAvisoDe, tiempoDe } from '../copy/alertas';
import { useTema } from '../theme/TemaContext';
import { ChipEstado } from './ChipEstado';
import { Icono } from './Icono';
import { Texto } from './Texto';

/** Fila de la lista B: fecha, motivo, nivel, estado (texto + ícono), responsable y tiempo restante. */
export function TarjetaAlerta({ alerta, onPress }: { alerta: VistaAlerta; onPress: () => void }) {
  const tema = useTema();
  const motivo = motivoDe(alerta);
  const nivel = nivelDe(alerta);
  const tiempo = tiempoDe(alerta);
  const seAviso = seAvisoDe(alerta);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={formatear(copy.alertas.verAlerta, { motivo })}
      style={({ pressed }) => ({
        backgroundColor: tema.colores.superficie,
        borderColor: alerta.abierta ? tema.colores.bordeFuerte : tema.colores.borde,
        borderWidth: tema.bordes.grueso,
        borderRadius: tema.bordes.radio,
        padding: tema.espacios.m,
        gap: tema.espacios.s,
        boxShadow: pressed ? undefined : tema.sombra,
        transform: pressed ? [{ translateX: 2 }, { translateY: 2 }] : undefined,
      })}
    >
      <Texto tamano="chico" color="textoSecundario">
        {fechaHora(alerta.creada_en)}
      </Texto>
      <Texto tamano="subtitulo" peso="extra">
        {motivo}
      </Texto>
      {nivel && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.xs }}>
          <Icono nombre="flag-outline" tamano={tema.tamanos.base} color={tema.colores.texto} />
          <Texto peso="negrita">{nivel}</Texto>
        </View>
      )}
      <ChipEstado estado={alerta.estado} inminente={esInminente(alerta)} />
      <Texto>{responsableDe(alerta)}</Texto>
      {tiempo && <Texto peso="seminegrita">{tiempo}</Texto>}
      {seAviso && (
        <Texto tamano="chico" color="textoSecundario">
          {seAviso}
        </Texto>
      )}
    </Pressable>
  );
}

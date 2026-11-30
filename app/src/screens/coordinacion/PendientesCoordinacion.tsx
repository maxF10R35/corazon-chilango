import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { View } from 'react-native';

import { api, type VistaAlerta } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Icono } from '../../components/Icono';
import { Pantalla } from '../../components/Pantalla';
import { TarjetaAvisosPush } from '../../components/TarjetaAvisosPush';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { motivoDe, nivelDe } from '../../copy/alertas';
import { copy, formatear } from '../../copy/es-MX';
import { telefonoVisible } from '../../copy/telefono';
import { fechaHora } from '../../copy/fechas';
import type { CoordinacionAreaParams } from '../../navigation/tipos';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { REFRESCO_MS } from '../familiar/PanelFamiliar';
import { AvisoServicio, HorarioCobertura, usePerfilCoordinacion } from './AvisoHorario';
import { IndicadoresCoordinacion } from './IndicadoresCoordinacion';
import { desdeCuandoDe, esInminente, intentosDe, tiempoParaCoordinacion } from './coordinacion';

const c = copy.coordinacion;

function Pendiente({ alerta, onAbrir }: { alerta: VistaAlerta; onAbrir: () => void }) {
  const tema = useTema();
  const inminente = esInminente(alerta);
  const nivel = nivelDe(alerta);
  const tiempo = tiempoParaCoordinacion(alerta);
  return (
    <Tarjeta
      acento={inminente ? 'accionBorde' : 'bordeFuerte'}
      style={inminente ? { backgroundColor: tema.colores.accionSuave } : undefined}
    >
      <Texto tamano="subtitulo" peso="extra">
        {formatear(c.persona, { nombre: alerta.persona_nombre_pila, id: alerta.persona_id })}
      </Texto>
      {nivel && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.xs }}>
          <Icono
            nombre={inminente ? 'alarm-light-outline' : 'flag-outline'}
            tamano={tema.tamanos.base}
            color={tema.colores.texto}
          />
          <Texto peso="extra">{nivel}</Texto>
        </View>
      )}
      {tiempo && (
        <Texto peso="extra" tamano={inminente ? 'subtitulo' : 'base'}>
          {tiempo}
        </Texto>
      )}
      <Texto>{motivoDe(alerta)}</Texto>
      {alerta.telefono && <Texto>{formatear(c.telefono, { telefono: telefonoVisible(alerta.telefono) })}</Texto>}
      <Texto tamano="chico">
        {desdeCuandoDe(alerta)}
      </Texto>
      <Texto tamano="chico">{intentosDe(alerta)}</Texto>
      <BotonGrande
        texto={c.abrir}
        etiqueta={formatear(c.abrirEtiqueta, { nombre: alerta.persona_nombre_pila })}
        variante={inminente ? 'accion' : 'principal'}
        icono="arrow-right"
        onPress={onAbrir}
      />
    </Tarjeta>
  );
}

/**
 * P24 (pieza 4 del docente): ordenadas por vencimiento, la que vence primero arriba; las R4 inminentes siempre van
 * primero (docs/04 §3 punto 9). Las cerradas o sin plazo, al final, como vinieron.
 */
export function porVencimiento(alertas: VistaAlerta[]): VistaAlerta[] {
  const clave = (a: VistaAlerta) => [esInminente(a) ? 0 : 1, a.vence_en ? Date.parse(a.vence_en) : Number.POSITIVE_INFINITY] as const;
  return [...alertas].sort((x, y) => {
    const [ix, vx] = clave(x);
    const [iy, vy] = clave(y);
    return ix - iy || vx - vy;
  });
}

/**
 * Pendientes de seguimiento humano (docs/04 §3, punto 9). La API solo le da a Coordinación las alertas en
 * «Pendiente de seguimiento humano» que tiene asignadas, ya ordenadas (R4 inminente arriba). Sin tendencia, señales
 * ni ficha. Se actualiza al entrar y cada 30 s.
 */
export function PendientesCoordinacion() {
  const navegacion = useNavigation<NativeStackNavigationProp<CoordinacionAreaParams>>();
  const { carga, recargar, actualizar } = useCarga(async () => (await api.alertas()).alertas);
  const perfil = usePerfilCoordinacion();

  useFocusEffect(
    useCallback(() => {
      void actualizar();
      const intervalo = setInterval(() => void actualizar(), REFRESCO_MS);
      return () => clearInterval(intervalo);
    }, [actualizar]),
  );

  return (
    <Pantalla alActualizar={actualizar}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {c.titulo}
      </Texto>
      <TarjetaAvisosPush />
      <AvisoServicio perfil={perfil} />
      <IndicadoresCoordinacion />
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && carga.datos.length === 0 && <Texto>{c.vacio}</Texto>}
      {carga.estado === 'ok' &&
        porVencimiento(carga.datos).map(alerta => (
          <Pendiente
            key={alerta.id}
            alerta={alerta}
            onAbrir={() => navegacion.navigate('DetalleAlerta', { alertaId: alerta.id })}
          />
        ))}
      <HorarioCobertura perfil={perfil} />
    </Pantalla>
  );
}

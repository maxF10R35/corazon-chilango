import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback } from 'react';

import { api } from '../../api/client';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Pantalla } from '../../components/Pantalla';
import { TarjetaAvisosPush } from '../../components/TarjetaAvisosPush';
import { TarjetaInvitaciones } from '../../components/TarjetaInvitaciones';
import { TarjetaAlerta } from '../../components/TarjetaAlerta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import type { FamiliarAreaParams } from '../../navigation/tipos';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { useCarga } from '../../state/useCarga';
import { REFRESCO_MS } from './PanelFamiliar';

/**
 * B · Alertas (docs/04 §3, punto 7): las que le llegaron de la persona que está viendo. La API ya las ordena
 * (abiertas y de nivel más alto primero). Se actualiza al entrar y cada 30 s.
 */
export function AlertasFamiliar() {
  const { persona, actualizarPersonas } = usePersonaSeguida();
  const navegacion = useNavigation<NativeStackNavigationProp<FamiliarAreaParams>>();
  const { carga, recargar, actualizar } = useCarga(async () => {
    const { alertas } = await api.alertas();
    return alertas.filter(a => a.persona_id === persona.persona_id);
  }, [persona.persona_id]);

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
        {copy.alertas.titulo}
      </Texto>
      <TarjetaAvisosPush />
      <TarjetaInvitaciones alResponder={actualizarPersonas} />
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && carga.datos.length === 0 && (
        <Texto>{formatear(copy.alertas.vacio, { nombre: persona.nombre_pila })}</Texto>
      )}
      {carga.estado === 'ok' &&
        carga.datos.map(alerta => (
          <TarjetaAlerta
            key={alerta.id}
            alerta={alerta}
            onPress={() => navegacion.navigate('DetalleAlerta', { alertaId: alerta.id })}
          />
        ))}
    </Pantalla>
  );
}

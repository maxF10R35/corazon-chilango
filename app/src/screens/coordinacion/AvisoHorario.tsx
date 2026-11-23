import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import { View } from 'react-native';

import { api, type PerfilCoordinacion } from '../../api/client';
import { Icono } from '../../components/Icono';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { fechaConDia } from '../../copy/fechas';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { tramosDeHorario } from './coordinacion';

const c = copy.coordinacion;

/** Perfil y horario de Coordinación con el reloj simulado; se vuelve a consultar al regresar a la pantalla. */
export function usePerfilCoordinacion(): PerfilCoordinacion | null {
  const { carga, actualizar } = useCarga(api.coordinacion);
  useFocusEffect(
    useCallback(() => {
      void actualizar();
    }, [actualizar]),
  );
  return carga.estado === 'ok' ? carga.datos : null;
}

/**
 * Aviso corto, arriba (docs/06 §A; decisión del equipo en P09): «Este servicio no es de emergencia» y si ahora hay
 * servicio. Fuera de horario solo se informa: las alertas siguen y sus plazos no se pausan.
 */
export function AvisoServicio({ perfil }: { perfil: PerfilCoordinacion | null }) {
  const tema = useTema();
  return (
    <Tarjeta acento="accionBorde">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: tema.espacios.s }}>
        <Icono
          nombre="alert-circle-outline"
          tamano={tema.tamanos.subtitulo}
          color={tema.colores.texto}
        />
        <Texto peso="extra" style={{ flex: 1 }}>
          {c.noEsEmergencia}
        </Texto>
      </View>
      {perfil && (
        <Texto peso="seminegrita" accessibilityLiveRegion="polite">
          {perfil.en_horario
            ? c.dentro
            : perfil.abre_en
              ? formatear(c.fuera, { cuando: fechaConDia(perfil.abre_en) })
              : c.fueraSinApertura}
        </Texto>
      )}
    </Tarjeta>
  );
}

/** El horario de cobertura completo, día por día (al final de la pantalla). */
export function HorarioCobertura({ perfil }: { perfil: PerfilCoordinacion | null }) {
  if (!perfil) return null;
  return (
    <Tarjeta acento="borde">
      <Texto peso="extra" accessibilityRole="header">
        {c.horario}
      </Texto>
      {tramosDeHorario(perfil.horario).map(tramo => (
        <Texto key={tramo}>{tramo}</Texto>
      ))}
    </Tarjeta>
  );
}

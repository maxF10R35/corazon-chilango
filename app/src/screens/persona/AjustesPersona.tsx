import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';

import { api } from '../../api/client';

import { BotonGrande } from '../../components/BotonGrande';
import { CuentaSesion } from '../../components/CuentaSesion';
import { ElegirVozCochi } from '../../components/ElegirVozCochi';
import { PermisosActivos } from '../../components/PermisosActivos';
import { useConfirmacion } from '../../components/Dialogo';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';
import type { PersonaMayorAreaParams } from '../../navigation/tipos';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { borrarHistorial } from './historial';
import { cambiarPermiso, mensajeDeError } from './permisos';

/** Ajustes de la persona mayor (docs/04 §3, punto 6). Mi familia va en su propia pestaña. */
export function AjustesPersona() {
  const navegacion = useNavigation<NativeStackNavigationProp<PersonaMayorAreaParams>>();
  const id = useSesion().usuario?.id ?? '';
  const { confirmar, dialogo } = useConfirmacion();
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const a = copy.ajustes;
  // P19: los permisos activos y «Dejar de compartir» se mudaron aquí desde «Platicar».
  const { carga, actualizar } = useCarga(() => api.persona(id), [id]);
  useFocusEffect(
    useCallback(() => {
      void actualizar();
    }, [actualizar]),
  );

  const dejarDeCompartir = async () => {
    setOcupado(true);
    setAviso(null);
    try {
      if (!(await cambiarPermiso(id, 'compartir_familiar', false, true, confirmar))) return;
      await actualizar();
      if (await borrarHistorial(id, confirmar, true)) setAviso(copy.historial.listo);
    } catch (e) {
      setAviso(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  const borrar = async () => {
    setAviso(null);
    try {
      if (await borrarHistorial(id, confirmar)) setAviso(copy.historial.listo);
    } catch (e) {
      setAviso(mensajeDeError(e));
    }
  };

  return (
    <Pantalla alActualizar={actualizar}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {a.titulo}
      </Texto>
      <BotonGrande
        texto={a.medicamentos}
        ayuda={a.medicamentosAyuda}
        icono="pill"
        onPress={() => navegacion.navigate('Medicamentos')}
      />
      {carga.estado === 'ok' && <PermisosActivos activos={carga.datos.permisos_activos} />}
      <BotonGrande
        texto={a.permisos}
        ayuda={a.permisosAyuda}
        icono="shield-check-outline"
        onPress={() => navegacion.navigate('Permisos')}
      />
      <BotonGrande
        texto={formatear(a.repasar, { asistente: ASSISTANT_NAME })}
        ayuda={formatear(a.repasarAyuda, { asistente: ASSISTANT_NAME })}
        variante="secundario"
        icono="robot-happy-outline"
        onPress={() => navegacion.navigate('Configuracion')}
      />
      <BotonGrande texto={a.viaje} variante="secundario" icono="airplane" onPress={() => navegacion.navigate('Viaje')} />
      <BotonGrande texto={a.senales} variante="secundario" icono="chart-timeline-variant" onPress={() => navegacion.navigate('Senales')} />
      <BotonGrande texto={a.ficha} variante="secundario" icono="account-heart-outline" onPress={() => navegacion.navigate('Ficha')} />
      <BotonGrande texto={a.borrarHistorial} variante="secundario" icono="delete-sweep-outline" onPress={borrar} />
      {carga.estado === 'ok' && carga.datos.permisos_activos.includes('compartir_familiar') && (
        <BotonGrande
          texto={a.dejarDeCompartir}
          variante="secundario"
          icono="account-cancel-outline"
          deshabilitado={ocupado}
          onPress={() => void dejarDeCompartir()}
        />
      )}
      <ElegirVozCochi />
      {aviso && (
        <Tarjeta acento="terciario">
          <Texto peso="negrita" accessibilityLiveRegion="polite">
            {aviso}
          </Texto>
        </Tarjeta>
      )}
      <CuentaSesion />
      {dialogo}
    </Pantalla>
  );
}

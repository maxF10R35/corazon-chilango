import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback } from 'react';

import { api, type VinculoPersona } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { Chip } from '../../components/Chip';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import type { FamiliarAreaParams } from '../../navigation/tipos';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { useCarga } from '../../state/useCarga';

const c = copy.contactos;
const ORDEN_DE_ESTADO: VinculoPersona['estado'][] = ['autorizado', 'aceptado', 'invitado', 'solicitud_pendiente'];

/** Contactos (D10, solo el principal): en orden de jerarquía y su estado, sin teléfonos; «Agregar contacto». */
export function ContactosFamiliar() {
  const { persona } = usePersonaSeguida();
  const navegacion = useNavigation<NativeStackNavigationProp<FamiliarAreaParams>>();
  const { carga, recargar, actualizar } = useCarga(() => api.vinculos(persona.persona_id), [persona.persona_id]);

  useFocusEffect(
    useCallback(() => {
      void actualizar();
    }, [actualizar]),
  );

  const nombre = persona.nombre_pila;
  const ordenados = (carga.estado === 'ok' ? carga.datos : [])
    .filter(v => v.estado !== 'revocado')
    .sort((x, y) => ORDEN_DE_ESTADO.indexOf(x.estado) - ORDEN_DE_ESTADO.indexOf(y.estado) || (x.orden ?? 99) - (y.orden ?? 99));

  return (
    <Pantalla alActualizar={actualizar}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {formatear(c.titulo, { nombre })}
      </Texto>
      <Texto>{formatear(c.intro, { nombre })}</Texto>
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {ordenados.map(v => (
        <Tarjeta key={v.familiar_id} acento={v.estado === 'autorizado' ? 'primario' : 'borde'}>
          <Texto tamano="subtitulo" peso="extra">
            {formatear(c.familiar, { nombre: v.nombre_pila, parentesco: v.parentesco })}
          </Texto>
          {v.estado === 'autorizado' && v.orden !== null && (
            <Chip texto={v.orden === 1 ? c.primero : formatear(c.orden, { orden: v.orden })} icono="format-list-numbered" tono="primario" />
          )}
          <Texto color="textoSecundario">{formatear(c.estados[v.estado] ?? v.estado, { nombre })}</Texto>
        </Tarjeta>
      ))}
      <BotonGrande texto={c.agregar} icono="account-plus-outline" onPress={() => navegacion.navigate('AltaContacto', {})} />
    </Pantalla>
  );
}

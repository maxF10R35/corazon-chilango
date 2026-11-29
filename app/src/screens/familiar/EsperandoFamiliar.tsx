import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CuentaSesion } from '../../components/CuentaSesion';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Icono } from '../../components/Icono';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';
import type { FamiliarAreaParams } from '../../navigation/tipos';
import { usePersonaSeguida } from '../../state/personaSeguida';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';

const t = copy.cuentas.esperando;

/**
 * Modo real (P21, docs/04 §3 punto 7a): el cuidador que registró a la persona, mientras ella no entra a la app. Nada
 * de sus señales ni alertas: solo que se espera su confirmación, los familiares que él agregó y «Agregar a otro».
 */
export function EsperandoFamiliar() {
  const tema = useTema();
  const { persona, varias, cambiar, actualizarPersonas } = usePersonaSeguida();
  const { usuario } = useSesion();
  const navegacion = useNavigation<NativeStackNavigationProp<FamiliarAreaParams>>();
  const { carga, recargar, actualizar } = useCarga(() => api.vinculos(persona.persona_id), [persona.persona_id]);
  useFocusEffect(
    useCallback(() => {
      void actualizar(); // al volver de agregar a alguien
    }, [actualizar]),
  );
  const otros = carga.estado === 'ok' ? carga.datos.filter(v => v.familiar_id !== usuario?.id && v.estado !== 'revocado') : [];

  return (
    <Pantalla alActualizar={() => Promise.all([actualizar(), actualizarPersonas()])}>
      <Tarjeta acento="primario">
        <Icono nombre="timer-sand" tamano={tema.tamanos.titulo} color={tema.colores.primario} />
        <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
          {formatear(t.titulo, { nombre: persona.nombre_pila })}
        </Texto>
        <Texto>{formatear(t.detalle, { asistente: ASSISTANT_NAME })}</Texto>
      </Tarjeta>
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {t.familiares}
      </Texto>
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && otros.length === 0 && <Texto color="textoSecundario">{t.ninguno}</Texto>}
      {otros.map(v => (
        <Tarjeta key={v.familiar_id} ligera>
          <Texto peso="negrita">{formatear(copy.contactos.familiar, { nombre: v.nombre_pila, parentesco: v.parentesco })}</Texto>
          <Texto color="textoSecundario">{formatear(copy.contactos.estados[v.estado] ?? v.estado, { nombre: persona.nombre_pila })}</Texto>
        </Tarjeta>
      ))}
      <BotonGrande texto={t.agregar} icono="account-plus-outline" onPress={() => navegacion.navigate('AltaContacto', {})} />
      {varias && <BotonGrande texto={copy.familiar.cambiarPersona} variante="secundario" icono="account-switch-outline" onPress={cambiar} />}
      <CuentaSesion />
    </Pantalla>
  );
}

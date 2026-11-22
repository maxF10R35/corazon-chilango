import { useState } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { fechaLarga } from '../../copy/fechas';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { mensajeDeError } from './permisos';

const t = copy.viaje;
const DIAS = [3, 7, 14] as const;

/** «Estoy de viaje» (docs/01 §3): R3 no avisa mientras dure. La fecha la calcula la API con el reloj de la demo. */
export function ViajePersona() {
  const id = useSesion().usuario?.id ?? '';
  const { carga, recargar, actualizar } = useCarga(() => api.persona(id), [id]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pausar = async (dias: number | null) => {
    setOcupado(true);
    setError(null);
    try {
      await api.pausar(id, dias);
      await actualizar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Pantalla>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto>{t.explicacion}</Texto>
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && (
        <>
          <Tarjeta acento={carga.datos.pausa_hasta ? 'primario' : 'borde'}>
            <Texto tamano="subtitulo" peso="extra" accessibilityLiveRegion="polite">
              {carga.datos.pausa_hasta ? formatear(t.activa, { fecha: fechaLarga(carga.datos.pausa_hasta) }) : t.inactiva}
            </Texto>
          </Tarjeta>
          {DIAS.map(dias => (
            <BotonGrande
              key={dias}
              texto={t.opciones[dias]}
              icono="airplane"
              variante="secundario"
              deshabilitado={ocupado}
              onPress={() => pausar(dias)}
            />
          ))}
          {carga.datos.pausa_hasta && (
            <BotonGrande texto={t.quitar} icono="home-outline" deshabilitado={ocupado} onPress={() => pausar(null)} />
          )}
        </>
      )}
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
    </Pantalla>
  );
}

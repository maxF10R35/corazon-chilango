import { useState } from 'react';

import { api, type SenalPlatica } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { Chip } from '../../components/Chip';
import { useConfirmacion } from '../../components/Dialogo';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Leyenda } from '../../components/Leyenda';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { fechaLarga } from '../../copy/fechas';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { mensajeDeError } from './permisos';

const t = copy.senales;

/** Texto de una señal: «Tristeza · confianza media», o «Señal inconclusa» si la confianza es baja (docs/01 §2). */
export function textoDeSenal(s: SenalPlatica): string {
  if (s.mostrar_como === 'inconcluso') return copy.fijos.inconcluso;
  return formatear(t.linea, { senal: t.etiquetas[s.senal] ?? s.senal, confianza: t.confianzas[s.confianza] });
}

/** «Mis señales» (docs/02 §2): cada plática con su señal, y «No era así» para que deje de contar. */
export function SenalesPersona() {
  const id = useSesion().usuario?.id ?? '';
  const { carga, recargar, actualizar } = useCarga(() => api.senales(id), [id]);
  const { confirmar, dialogo } = useConfirmacion();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const noEraAsi = async (sesionId: number) => {
    if (!(await confirmar(t.confirmarNoEraAsi))) return;
    setOcupado(true);
    setError(null);
    try {
      await api.noEraAsi(id, sesionId);
      await actualizar();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Pantalla alActualizar={actualizar}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto>{t.intro}</Texto>
      <Leyenda />
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && carga.datos.length === 0 && <Texto>{t.vacio}</Texto>}
      {carga.estado === 'ok' &&
        carga.datos.map(s => (
          <Tarjeta key={s.sesion_id} acento={s.corregida_por_persona ? 'borde' : 'bordeFuerte'}>
            <Texto color="textoSecundario">{fechaLarga(s.fecha)}</Texto>
            <Texto tamano="subtitulo" peso="extra">
              {textoDeSenal(s)}
            </Texto>
            {s.corregida_por_persona ? (
              <Chip texto={t.corregida} icono="check-circle-outline" />
            ) : (
              <BotonGrande
                texto={t.noEraAsi}
                etiqueta={formatear(t.noEraAsiEtiqueta, { fecha: fechaLarga(s.fecha) })}
                variante="secundario"
                deshabilitado={ocupado}
                onPress={() => noEraAsi(s.sesion_id)}
              />
            )}
          </Tarjeta>
        ))}
      {dialogo}
    </Pantalla>
  );
}

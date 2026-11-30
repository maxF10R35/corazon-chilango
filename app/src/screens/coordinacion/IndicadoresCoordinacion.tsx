import { View } from 'react-native';

import { api, type CifraIndicador } from '../../api/client';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { duracion } from '../../copy/alertas';
import { copy, formatear } from '../../copy/es-MX';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';

const t = copy.coordinacion.indicadores;
const porcentaje = (valor: number) => formatear(t.porcentaje, { valor: Math.round(valor * 100) });

function Indicador({ titulo, detalle, cifra, mostrar }: { titulo: string; detalle: string; cifra: CifraIndicador; mostrar: (v: number) => string }) {
  const tema = useTema();
  const estaSemana = cifra.por_semana[0];
  const niveles = Object.entries(cifra.por_nivel).filter((e): e is [string, number] => e[1] !== null);
  return (
    <Tarjeta ligera>
      <Texto peso="negrita" accessibilityRole="header">
        {titulo}
      </Texto>
      <Texto tamano="titulo" peso="extra">
        {cifra.total === null ? t.pocas : mostrar(cifra.total)}
      </Texto>
      <Texto tamano="chico" color="textoSecundario">
        {detalle}
      </Texto>
      {(estaSemana !== null || niveles.length > 0) && (
        <View style={{ gap: tema.espacios.xs }}>
          {estaSemana !== null && <Texto tamano="chico">{formatear(t.estaSemana, { valor: mostrar(estaSemana) })}</Texto>}
          {niveles.map(([nivel, valor]) => (
            <Texto key={nivel} tamano="chico">
              {formatear(t.porNivel, { nivel: copy.niveles[Number(nivel) as 1 | 2 | 3 | 4], valor: mostrar(valor) })}
            </Texto>
          ))}
        </View>
      )}
    </Tarjeta>
  );
}

/**
 * Pieza 4 del docente (P24, #75): tres indicadores para saber si el servicio funciona. Agregados, sin nombres; con menos
 * de 5 alertas dicen que aún son pocas. Si no se pudieron cargar, no se muestra nada (la lista sigue).
 */
export function IndicadoresCoordinacion() {
  const { carga } = useCarga(api.indicadoresCoordinacion);
  if (carga.estado !== 'ok') return null;
  const d = carga.datos;
  // Un servidor de antes de P24 (o una respuesta rara) no trae las tres cifras: mejor no mostrar nada.
  const completos = [d?.atendidas_en_plazo, d?.tiempo_medio_cierre_min, d?.llegan_a_coordinacion].every(
    c => c && Array.isArray(c.por_semana) && typeof c.por_nivel === 'object',
  );
  if (!completos) return null;
  return (
    <>
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Texto tamano="chico" color="textoSecundario">
        {formatear(t.periodo, { dias: d.dias })}
      </Texto>
      <Indicador titulo={t.enPlazo.titulo} detalle={t.enPlazo.detalle} cifra={d.atendidas_en_plazo} mostrar={porcentaje} />
      <Indicador titulo={t.cierre.titulo} detalle={t.cierre.detalle} cifra={d.tiempo_medio_cierre_min} mostrar={duracion} />
      <Indicador titulo={t.llegan.titulo} detalle={t.llegan.detalle} cifra={d.llegan_a_coordinacion} mostrar={porcentaje} />
    </>
  );
}

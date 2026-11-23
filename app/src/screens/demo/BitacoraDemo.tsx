import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import {
  api,
  type EventoBitacora,
  type SesionBitacora,
  type TecnicoBitacora,
} from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Opcion } from '../../components/Opcion';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { fechaHora } from '../../copy/fechas';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { nombreDeSenal } from '../familiar/senales';

const b = copy.panel.bitacora;
const VISTAS = ['alertas', 'sesiones', 'tecnicos'] as const;
type Vista = (typeof VISTAS)[number];
const PLATICAS_A_LA_VISTA = 10;

function Fila({ lineas }: { lineas: (string | null | false)[] }) {
  const tema = useTema();
  const [primera, ...resto] = lineas.filter((l): l is string => !!l);
  return (
    <View
      style={{
        gap: tema.espacios.xs,
        paddingTop: tema.espacios.s,
        borderTopWidth: tema.bordes.delgado,
        borderTopColor: tema.colores.borde,
      }}
    >
      <Texto peso="negrita">{primera}</Texto>
      {resto.map((linea, i) => (
        <Texto key={i} tamano="chico">
          {linea}
        </Texto>
      ))}
    </View>
  );
}

function actor(e: EventoBitacora): string {
  if (e.actor_tipo === 'sistema' || e.actor_tipo === 'coordinacion') return b.actores[e.actor_tipo];
  return e.actor_nombre ?? e.actor_id;
}

function Eventos({ eventos }: { eventos: EventoBitacora[] }) {
  const [alerta, setAlerta] = useState<number | null>(null);
  if (eventos.length === 0) return <Texto>{b.sinEventos}</Texto>;
  const alertas = [...new Map(eventos.map(e => [e.alerta_id, e])).values()];
  const visibles = alerta === null ? eventos : eventos.filter(e => e.alerta_id === alerta);
  return (
    <>
      <Texto peso="extra">{b.queAlerta}</Texto>
      <View accessibilityRole="radiogroup" accessibilityLabel={b.queAlerta}>
        <Opcion texto={b.todas} elegida={alerta === null} onElegir={() => setAlerta(null)} />
        {alertas.map(e => (
          <Opcion
            key={e.alerta_id}
            texto={formatear(b.filtro, {
              id: e.alerta_id,
              regla: e.regla,
              persona: e.persona_alias ?? e.persona_id,
            })}
            elegida={alerta === e.alerta_id}
            onElegir={() => setAlerta(e.alerta_id)}
          />
        ))}
      </View>
      {visibles.map((e, i) => (
        <Fila
          key={i}
          lineas={[
            formatear(b.evento, {
              fecha: fechaHora(e.fecha),
              id: e.alerta_id,
              regla: e.regla,
              persona: e.persona_alias ?? e.persona_id,
            }),
            e.de_estado === null
              ? formatear(b.creada, { a: e.a_estado })
              : e.de_estado === e.a_estado
                ? formatear(b.sinCambio, { a: e.a_estado })
                : formatear(b.cambio, { de: e.de_estado, a: e.a_estado }),
            e.motivo ? formatear(b.quien, { actor: actor(e), motivo: e.motivo }) : actor(e),
          ]}
        />
      ))}
    </>
  );
}

function duracion(segundos: number): string {
  return segundos < 60 ? b.menosDeUnMinuto : formatear(b.minutos, { n: Math.round(segundos / 60) });
}

function Platicas({ sesiones }: { sesiones: SesionBitacora[] }) {
  const [todas, setTodas] = useState(false);
  if (sesiones.length === 0) return <Texto>{b.sinPlaticas}</Texto>;
  const recientes = [...sesiones].reverse();
  const visibles = todas ? recientes : recientes.slice(0, PLATICAS_A_LA_VISTA);
  return (
    <>
      {visibles.map((s, i) => (
        <Fila
          key={i}
          lineas={[
            formatear(b.platica, {
              fecha: fechaHora(s.fecha),
              persona: s.persona_alias ?? s.persona_id,
              duracion: duracion(s.duracion_seg),
            }),
            formatear(copy.senales.linea, {
              senal: nombreDeSenal(s.etiqueta),
              confianza: copy.senales.confianzas[s.confianza],
            }),
            formatear(s.experimental ? b.experimental : b.version, {
              version: s.version_clasificador,
            }),
            formatear(b.consentimiento, {
              si: s.consentimiento_aplicado ? copy.comun.si : copy.comun.no,
            }),
            s.regla_alerta === '0' || s.alerta_id === null
              ? b.reglaNinguna
              : formatear(b.reglaAlerta, { regla: s.regla_alerta, id: s.alerta_id }),
            !!s.senal_apertura &&
              !!s.senal_cierre &&
              formatear(b.aperturaCierre, {
                apertura: nombreDeSenal(s.senal_apertura),
                cierre: nombreDeSenal(s.senal_cierre),
              }),
            s.hubo_malestar_fisico && b.malestar,
            s.corregida_por_persona && b.corregida,
          ]}
        />
      ))}
      {!todas && sesiones.length > PLATICAS_A_LA_VISTA && (
        <BotonGrande
          texto={formatear(b.verTodas, { n: sesiones.length })}
          variante="secundario"
          onPress={() => setTodas(true)}
        />
      )}
    </>
  );
}

function Tecnicos({ tecnicos }: { tecnicos: TecnicoBitacora[] }) {
  if (tecnicos.length === 0) return <Texto>{b.sinTecnicos}</Texto>;
  return (
    <>
      {tecnicos.map((t, i) => (
        <Fila
          key={i}
          lineas={[
            formatear(b.tecnico, {
              fecha: fechaHora(t.fecha),
              persona: t.persona_alias ?? t.persona_id,
            }),
            b.tipos[t.tipo] ?? t.tipo,
            t.motivo,
          ]}
        />
      ))}
    </>
  );
}

/**
 * Bitácora del Panel (docs/03, Demo/Admin; docs/05): eventos de cada alerta con quién hizo el cambio (filtro por
 * alerta para mostrar su historial completo), pláticas con solo lo que se guarda y eventos técnicos. Se vuelve a
 * consultar cada vez que el Panel mueve el reloj o reinicia (`version`).
 */
export function BitacoraDemo({ version }: { version: number }) {
  const { carga, recargar, actualizar } = useCarga(api.demo.bitacora);
  const [vista, setVista] = useState<Vista>('alertas');
  const primera = useRef(true);

  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    void actualizar();
  }, [version, actualizar]);

  return (
    <Tarjeta>
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {b.titulo}
      </Texto>
      <Texto tamano="chico" color="textoSecundario">
        {b.nota}
      </Texto>
      <Texto peso="extra">{b.queMostrar}</Texto>
      <View accessibilityRole="radiogroup" accessibilityLabel={b.queMostrar}>
        {VISTAS.map(v => (
          <Opcion key={v} texto={b.vistas[v]} elegida={vista === v} onElegir={() => setVista(v)} />
        ))}
      </View>
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && vista === 'alertas' && <Eventos eventos={carga.datos.alertas} />}
      {carga.estado === 'ok' && vista === 'sesiones' && (
        <Platicas sesiones={carga.datos.sesiones} />
      )}
      {carga.estado === 'ok' && vista === 'tecnicos' && (
        <Tecnicos tecnicos={carga.datos.tecnicos} />
      )}
    </Tarjeta>
  );
}

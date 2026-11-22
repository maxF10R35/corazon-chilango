import { api } from '../api/client';
import { copy, formatear } from '../copy/es-MX';
import { useCarga } from '../state/useCarga';
import { BotonGrande } from './BotonGrande';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

const textos = copy.estadoApi;

/** Comprueba que la app llega a GET /health (Panel de demo). */
export function EstadoServidor() {
  const { carga, recargar } = useCarga(api.salud);
  return (
    <Tarjeta acento={carga.estado === 'error' ? 'accionBorde' : 'bordeFuerte'}>
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {textos.titulo}
      </Texto>
      <Texto peso="negrita" accessibilityLiveRegion="polite">
        {carga.estado === 'cargando'
          ? textos.consultando
          : carga.estado === 'ok'
            ? formatear(textos.ok, { status: carga.datos.status })
            : textos.error}
      </Texto>
      {carga.estado === 'ok' && <Texto>{formatear(textos.modo, { modo: carga.datos.modo })}</Texto>}
      {carga.estado === 'error' && <Texto>{formatear(textos.detalleError, { url: api.url })}</Texto>}
      <Texto color="textoSecundario">{formatear(textos.servidor, { url: api.url })}</Texto>
      <BotonGrande
        texto={textos.reintentar}
        ayuda={textos.reintentarAyuda}
        variante="secundario"
        onPress={recargar}
        deshabilitado={carga.estado === 'cargando'}
      />
    </Tarjeta>
  );
}

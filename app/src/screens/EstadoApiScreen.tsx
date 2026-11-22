import { useCallback, useEffect, useState } from 'react';
import { ScrollView } from 'react-native';

import { api, type Salud } from '../api/client';
import { BotonGrande } from '../components/BotonGrande';
import { Tarjeta } from '../components/Tarjeta';
import { Texto } from '../components/Texto';
import { copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';

type Estado = { tipo: 'consultando' } | { tipo: 'ok'; salud: Salud } | { tipo: 'error' };

const textos = copy.estadoApi;

/** Pantalla temporal (fase 1): comprueba que la app llega a GET /health. En el paso C pasa al Panel de demo. */
export function EstadoApiScreen() {
  const tema = useTema();
  const [estado, setEstado] = useState<Estado>({ tipo: 'consultando' });

  const consultar = useCallback(async () => {
    setEstado({ tipo: 'consultando' });
    try {
      setEstado({ tipo: 'ok', salud: await api.salud() });
    } catch {
      setEstado({ tipo: 'error' });
    }
  }, []);

  useEffect(() => {
    void consultar();
  }, [consultar]);

  return (
    <ScrollView contentContainerStyle={{ padding: tema.espacios.l, gap: tema.espacios.l }}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {textos.titulo}
      </Texto>
      <Texto color="textoSecundario">{textos.subtitulo}</Texto>
      <Tarjeta acento={estado.tipo === 'error' ? 'accionBorde' : 'bordeFuerte'}>
        <Texto peso="negrita" accessibilityLiveRegion="polite">
          {estado.tipo === 'consultando'
            ? textos.consultando
            : estado.tipo === 'ok'
              ? formatear(textos.ok, { status: estado.salud.status })
              : textos.error}
        </Texto>
        {estado.tipo === 'ok' && <Texto>{formatear(textos.modo, { modo: estado.salud.modo })}</Texto>}
        {estado.tipo === 'error' && <Texto>{formatear(textos.detalleError, { url: api.url })}</Texto>}
        <Texto color="textoSecundario">{formatear(textos.servidor, { url: api.url })}</Texto>
      </Tarjeta>
      <BotonGrande
        texto={textos.reintentar}
        ayuda={textos.reintentarAyuda}
        onPress={consultar}
        deshabilitado={estado.tipo === 'consultando'}
      />
    </ScrollView>
  );
}

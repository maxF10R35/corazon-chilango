import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { ErrorApi, api, type EnlaceActivacion } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { Chip } from '../../components/Chip';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy, formatear } from '../../copy/es-MX';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';
import { useTema } from '../../theme/TemaContext';
import { mensajeDeError } from '../persona/permisos';

const e = copy.panel.enlaces;
const ICONOS = {
  sin_usar: 'email-outline',
  usado: 'email-check-outline',
  vencido: 'email-remove-outline',
} as const;

/**
 * Enlaces de activación simulados (docs/09 §2; Escenario 7, paso 3): el correo que en la demo no se envía. «Activar
 * y entrar» usa el enlace sin usuario (quien lo recibe todavía no tiene cuenta) y entra como el contacto nuevo.
 */
export function EnlacesDemo({ version }: { version: number }) {
  const tema = useTema();
  const { entrar } = useSesion();
  const { carga, recargar, actualizar } = useCarga(api.demo.enlaces);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const primera = useRef(true);

  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    void actualizar();
  }, [version, actualizar]);

  const activar = async (enlace: EnlaceActivacion) => {
    setOcupado(true);
    setError(null);
    try {
      await api.activarContacto(enlace.token);
      const nuevo = (await api.usuarios()).find(u => u.id === enlace.familiar_id);
      if (nuevo) {
        entrar(nuevo);
        return;
      }
      await actualizar();
    } catch (err) {
      setError(err instanceof ErrorApi && err.estado === 410 ? e.yaNoSirve : mensajeDeError(err));
      await actualizar();
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Tarjeta>
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {e.titulo}
      </Texto>
      <Texto tamano="chico" color="textoSecundario">
        {e.nota}
      </Texto>
      {error && (
        <Texto peso="negrita" accessibilityRole="alert">
          {error}
        </Texto>
      )}
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && carga.datos.length === 0 && <Texto>{e.sinEnlaces}</Texto>}
      {carga.estado === 'ok' &&
        carga.datos.map(enlace => {
          const nombre = enlace.nombre_pila ?? enlace.correo;
          return (
            <View
              key={enlace.token}
              style={{
                gap: tema.espacios.xs,
                paddingTop: tema.espacios.s,
                borderTopWidth: tema.bordes.delgado,
                borderTopColor: tema.colores.borde,
              }}
            >
              <Texto peso="negrita">{formatear(e.para, { nombre, correo: enlace.correo })}</Texto>
              {enlace.persona_alias && (
                <Texto tamano="chico">
                  {formatear(e.deQuien, {
                    persona: enlace.persona_alias,
                    parentesco: enlace.parentesco ?? '',
                  })}
                </Texto>
              )}
              <Chip
                texto={e.estados[enlace.estado]}
                icono={ICONOS[enlace.estado]}
                tono={enlace.estado === 'sin_usar' ? 'primario' : 'neutro'}
              />
              {enlace.estado === 'sin_usar' && (
                <BotonGrande
                  texto={formatear(e.activar, { nombre })}
                  icono="account-check-outline"
                  deshabilitado={ocupado}
                  onPress={() => activar(enlace)}
                />
              )}
            </View>
          );
        })}
    </Tarjeta>
  );
}

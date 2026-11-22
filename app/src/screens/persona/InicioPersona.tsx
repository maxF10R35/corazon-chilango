import { api } from '../../api/client';
import { Cargando, ErrorCarga } from '../../components/EstadoCarga';
import { Pantalla } from '../../components/Pantalla';
import { Provisional } from '../../components/Provisional';
import { Texto } from '../../components/Texto';
import { ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';
import { useSesion } from '../../state/sesion';
import { useCarga } from '../../state/useCarga';

/** Pantalla A (provisional): saluda con el nombre que la persona confirmó; "Toque y hable" llega en P07. */
export function InicioPersona() {
  const { usuario } = useSesion();
  const id = usuario?.id ?? '';
  const { carga, recargar } = useCarga(() => api.persona(id), [id]);
  return (
    <Pantalla>
      {carga.estado === 'cargando' && <Cargando />}
      {carga.estado === 'error' && <ErrorCarga error={carga.error} reintentar={recargar} />}
      {carga.estado === 'ok' && (
        <Texto tamano="enorme" peso="extra" centrado accessibilityRole="header">
          {formatear(copy.inicio.saludo, { nombre: carga.datos.nombre })}
        </Texto>
      )}
      <Provisional
        titulo={formatear(copy.provisional.personaMayor.titulo, { asistente: ASSISTANT_NAME })}
        descripcion={copy.provisional.personaMayor.descripcion}
        fase={7}
      />
    </Pantalla>
  );
}

import { View } from 'react-native';

import { copy, formatear, type EstadoAlerta } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { Chip, type Tono } from './Chip';
import type { NombreIcono } from './Icono';
import { Texto } from './Texto';

/** Ícono y tono de cada estado válido (CLAUDE.md §4). */
export const ASPECTO_ESTADO: Record<EstadoAlerta, { icono: NombreIcono; tono: Tono }> = {
  Nueva: { icono: 'bell-outline', tono: 'accion' },
  Notificada: { icono: 'bell-ring-outline', tono: 'accion' },
  'En revisión': { icono: 'eye-outline', tono: 'accion' },
  'Sin respuesta': { icono: 'clock-alert-outline', tono: 'accion' },
  'Pendiente de seguimiento humano': { icono: 'account-supervisor-outline', tono: 'primario' },
  Atendida: { icono: 'check-circle-outline', tono: 'terciario' },
  Descartada: { icono: 'close-circle-outline', tono: 'neutro' },
  'Cerrada por revocación': { icono: 'lock-outline', tono: 'neutro' },
};

/** Estado de una alerta: nombre válido + ícono, y opcionalmente su explicación en lenguaje simple. En R4
 * inminente, «Pendiente de seguimiento humano» no es porque nadie respondió: Coordinación la tiene desde el inicio. */
export function ChipEstado({
  estado,
  conExplicacion = false,
  inminente = false,
}: {
  estado: EstadoAlerta;
  conExplicacion?: boolean;
  inminente?: boolean;
}) {
  const tema = useTema();
  const explicacion =
    inminente && estado === 'Pendiente de seguimiento humano'
      ? copy.pendienteInminente
      : copy.estadosAlerta[estado];
  const { icono, tono } = ASPECTO_ESTADO[estado];
  const etiqueta = formatear(copy.etiquetaEstado, { estado, explicacion });
  if (!conExplicacion) return <Chip texto={estado} icono={icono} tono={tono} etiqueta={etiqueta} />;
  return (
    <View style={{ gap: tema.espacios.xs }}>
      <Chip texto={estado} icono={icono} tono={tono} etiqueta={etiqueta} />
      <Texto
        tamano="chico"
        color="textoSecundario"
        importantForAccessibility="no"
        accessibilityElementsHidden
      >
        {explicacion}
      </Texto>
    </View>
  );
}

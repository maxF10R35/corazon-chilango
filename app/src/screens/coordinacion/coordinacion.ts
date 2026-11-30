import type { PerfilCoordinacion, VistaAlerta } from '../../api/client';
import { esInminente, tiempoDe } from '../../copy/alertas';
import { copy, formatear } from '../../copy/es-MX';
import { fechaHora } from '../../copy/fechas';

const c = copy.coordinacion;

/** «09:00» → «9:00». */
function hora(texto: string): string {
  return texto.replace(/^0(\d)/, '$1');
}

/**
 * El horario de los 7 días en frases, juntando los días seguidos con el mismo horario: «Lunes a viernes: de 9:00 a
 * 18:00», «Sábado: de 10:00 a 15:00», «Domingo: sin servicio».
 */
export function tramosDeHorario(horario: PerfilCoordinacion['horario']): string[] {
  const grupos: { desde: number; hasta: number; inicio: string | null; fin: string | null }[] = [];
  for (const { dia, desde, hasta } of [...horario].sort((x, y) => x.dia - y.dia)) {
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.hasta === dia - 1 && ultimo.inicio === desde && ultimo.fin === hasta)
      ultimo.hasta = dia;
    else grupos.push({ desde: dia, hasta: dia, inicio: desde, fin: hasta });
  }
  return grupos.map(g => {
    const dias =
      g.desde === g.hasta
        ? c.dias[g.desde]
        : formatear(c.rango, {
            desde: c.dias[g.desde],
            hasta: c.dias[g.hasta].toLocaleLowerCase('es-MX'),
          });
    return g.inicio && g.fin
      ? formatear(c.tramo, { dias, desde: hora(g.inicio), hasta: hora(g.fin) })
      : formatear(c.sinServicio, { dias });
  });
}

export { esInminente };

/** En R4 inminente, el contador de minutos (docs/04 §3, punto 9); en las demás, «Vence en 4 h». */
export function tiempoParaCoordinacion(alerta: VistaAlerta): string | null {
  if (laTieneLaFamilia(alerta)) return null; // el plazo es del familiar, no de Coordinación
  const s = alerta.segundos_restantes;
  if (!esInminente(alerta) || s === null) return tiempoDe(alerta);
  return s > 0
    ? formatear(c.quedan, { min: Math.ceil(s / 60) })
    : formatear(c.vencioHace, { min: Math.floor(-s / 60) });
}

/** #70: una R4 alta que Coordinación tuvo primero y pasó a la familia porque no se confirmó contacto a tiempo. */
export function laTieneLaFamilia(alerta: VistaAlerta): boolean {
  return alerta.responsable?.tipo === 'familiar';
}

/** «Pendiente desde el…» o, si ya pasó a la familia, a quién y cuándo. */
export function desdeCuandoDe(alerta: VistaAlerta): string {
  const fecha = fechaHora(alerta.inicio_responsable);
  return laTieneLaFamilia(alerta)
    ? formatear(c.laTieneLaFamilia, { nombre: alerta.responsable?.nombre ?? '', fecha })
    : formatear(c.pendienteDesde, { fecha });
}

export function intentosDe(alerta: VistaAlerta): string {
  const n = alerta.intentos ?? 0;
  return n === 0 ? c.sinIntentos : n === 1 ? c.unIntento : formatear(c.variosIntentos, { n });
}

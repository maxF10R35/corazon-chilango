import type { NombreIcono } from '../../components/Icono';
import { copy } from '../../copy/es-MX';

/** Íconos neutros por señal: todos del mismo color, sin semáforo (docs/04 §1). El texto siempre acompaña. */
export const ICONO_SENAL: Record<string, NombreIcono> = {
  tranquilidad: 'leaf',
  'alegría': 'emoticon-happy-outline',
  nostalgia: 'image-filter-hdr',
  tristeza: 'weather-rainy',
  soledad: 'account-outline',
  inquietud: 'weather-windy',
  enojo: 'weather-lightning',
  inconcluso: 'help-circle-outline',
};

/** «Tranquilidad», «Señal inconclusa»… */
export function nombreDeSenal(senal: string): string {
  if (senal === 'malestar_fisico') return copy.familiar.malestar;
  return copy.senales.etiquetas[senal] ?? senal;
}

/** Para frases: «Señales de tranquilidad en 3 de 7 días». */
export function senalEnFrase(senal: string): string {
  return nombreDeSenal(senal).toLocaleLowerCase('es-MX');
}

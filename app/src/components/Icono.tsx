import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

export type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Ícono decorativo: el significado siempre va también en texto (docs/04 §6), así que se oculta al lector. */
export function Icono({ nombre, tamano, color }: { nombre: NombreIcono; tamano: number; color: string }) {
  return (
    <MaterialCommunityIcons
      name={nombre}
      size={tamano}
      color={color}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    />
  );
}

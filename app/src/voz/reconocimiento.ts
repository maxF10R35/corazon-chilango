/**
 * Reconocimiento de voz: NO en esta fase (P07, punto 4). En la demo la persona escribe o toca una frase sugerida.
 *
 * TODO(reconocimiento): implementar `ReconocedorDeVoz` con un motor real y cambiar `reconocedor`.
 * - Igual que el texto escrito: lo reconocido es temporal, va a POST /sesiones/{id}/turno y no se guarda.
 * - Si el motor manda audio a un servicio externo, actualizar la declaración de Permisos → «Qué pasa con lo que
 *   platica» y docs/02 antes de activarlo.
 */
export interface ReconocedorDeVoz {
  /** Si hay micrófono y motor disponibles (y permiso del sistema). */
  disponible(): Promise<boolean>;
  /** Escucha hasta que la persona termina de hablar y devuelve el texto. */
  escuchar(): Promise<string>;
  detener(): void;
}

export const reconocedor: ReconocedorDeVoz = {
  disponible: async () => false,
  escuchar: async () => {
    throw new Error('Reconocimiento de voz no disponible en la demo');
  },
  detener: () => undefined,
};

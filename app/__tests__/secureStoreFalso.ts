/** expo-secure-store en memoria para las pruebas (P21): cada prueba puede ver o preparar el token guardado. */
export const guardado = new Map<string, string>();

export const getItemAsync = jest.fn(async (clave: string) => guardado.get(clave) ?? null);
export const setItemAsync = jest.fn(async (clave: string, valor: string) => {
  guardado.set(clave, valor);
});
export const deleteItemAsync = jest.fn(async (clave: string) => {
  guardado.delete(clave);
});
export const isAvailableAsync = jest.fn(async () => true);

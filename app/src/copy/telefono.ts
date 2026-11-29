/**
 * Teléfonos (P22, #57, docs/04 §6): se guardan con 10 dígitos, sin «+52», y se muestran como «55 1234 5678». Para
 * marcar se usan solo los 10 dígitos. Acepta también lo guardado antes de P22 («+52 55 0000 0012»).
 */
export function diezDigitos(telefono: string): string {
  const digitos = telefono.replace(/\D/g, '');
  return digitos.length === 12 && digitos.startsWith('52') ? digitos.slice(2) : digitos;
}

/** «5512345678» → «55 1234 5678» (si no son 10 dígitos, lo deja como viene). */
export function telefonoVisible(telefono: string): string {
  const d = diezDigitos(telefono);
  return d.length === 10 ? `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}` : telefono;
}

/** Lo que abre el marcador del teléfono: `tel:5512345678`. La app no llama sola. */
export function enlaceParaMarcar(telefono: string): string {
  return `tel:${diezDigitos(telefono)}`;
}

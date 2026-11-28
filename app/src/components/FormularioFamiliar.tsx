import { useState } from 'react';

import type { ContactoNuevo } from '../api/client';
import { copy, formatear } from '../copy/es-MX';
import { BotonGrande } from './BotonGrande';
import { CampoTexto } from './CampoTexto';

const t = copy.configuracion;
const VACIO: ContactoNuevo = { nombre_pila: '', parentesco: '', telefono: '', correo: '' };
// Las mismas reglas que la API (datos ficticios, CLAUDE.md regla 10): así se avisa antes de enviar (#38). Desde P20
// (#42) el teléfono se escribe con 10 dígitos, sin espacios, y la app agrega el +52 al guardar.
const DIGITOS = 10;
const TELEFONO_FICTICIO = /^550000\d{4}$/;
const CORREO_FICTICIO = /^[^\s@]+@ejemplo\.com$/i;

type Campo = 'nombre_pila' | 'parentesco' | 'telefono' | 'correo';

/** Qué dato falta o no tiene el formato de la demostración (vacío si todo está bien). */
export function revisarFamiliar(datos: ContactoNuevo): Partial<Record<Campo, string>> {
  const errores: Partial<Record<Campo, string>> = {};
  if (!datos.nombre_pila.trim()) errores.nombre_pila = t.familiarErrores.nombre_pila;
  if (!datos.parentesco.trim()) errores.parentesco = t.familiarErrores.parentesco;
  const telefono = errorDeTelefono(datos.telefono);
  if (telefono) errores.telefono = telefono;
  if (!CORREO_FICTICIO.test(datos.correo.trim())) errores.correo = t.familiarErrores.correo;
  return errores;
}

/** Solo dígitos, hasta 10: lo que se ve en el campo mientras se escribe (P20, #42). */
export function soloDigitos(escrito: string): string {
  return escrito.replace(/\D/g, '').slice(0, DIGITOS);
}

export function errorDeTelefono(digitos: string): string | undefined {
  const e = t.familiarErrores;
  if (digitos.length === 0) return e.telefonoVacio;
  const faltan = DIGITOS - digitos.length;
  if (faltan === 1) return e.telefonoFalta;
  if (faltan > 1) return formatear(e.telefonoFaltan, { n: faltan });
  return TELEFONO_FICTICIO.test(digitos) ? undefined : e.telefono;
}

/** «5500000441» → «+52 55 0000 0441», el formato de la semilla y de la API. */
export function telefonoParaGuardar(digitos: string): string {
  return `+52 ${digitos.slice(0, 2)} ${digitos.slice(2, 6)} ${digitos.slice(6)}`;
}

/**
 * Alta de un contacto con datos ficticios: nombre, parentesco, teléfono y correo (caso C de docs/09). El familiar
 * principal agrega además apodos (D10) y, si atiende una R5, llega con el nombre que pidió la persona.
 */
export function FormularioFamiliar({
  ocupado,
  onGuardar,
  onCancelar,
  apodos,
  nombreInicial = '',
}: {
  ocupado: boolean;
  onGuardar: (datos: ContactoNuevo) => void;
  onCancelar: () => void;
  apodos?: { etiqueta: string; ayuda: string };
  nombreInicial?: string;
}) {
  const [datos, setDatos] = useState<ContactoNuevo>({ ...VACIO, nombre_pila: nombreInicial });
  const [listaApodos, setListaApodos] = useState('');
  // Los errores se muestran después del primer intento de guardar, y se van quitando mientras se corrige.
  const [intento, setIntento] = useState(false);
  const errores = intento ? revisarFamiliar(datos) : {};
  return (
    <>
      <CampoTexto
        etiqueta={t.familiarNombre}
        error={errores.nombre_pila}
        valor={datos.nombre_pila}
        onCambio={v => setDatos({ ...datos, nombre_pila: v })}
        autoCapitalize="words"
      />
      <CampoTexto
        etiqueta={t.familiarParentesco}
        error={errores.parentesco}
        valor={datos.parentesco}
        onCambio={v => setDatos({ ...datos, parentesco: v })}
      />
      <CampoTexto
        etiqueta={t.familiarTelefono}
        error={errores.telefono}
        placeholder={t.familiarTelefonoEjemplo}
        valor={datos.telefono}
        keyboardType="number-pad"
        maxLength={DIGITOS}
        onCambio={v => setDatos({ ...datos, telefono: soloDigitos(v) })}
      />
      <CampoTexto
        etiqueta={t.familiarCorreo}
        ayuda={t.familiarAyuda}
        error={errores.correo}
        placeholder={t.familiarCorreoEjemplo}
        valor={datos.correo}
        keyboardType="email-address"
        autoCapitalize="none"
        onCambio={v => setDatos({ ...datos, correo: v })}
      />
      {apodos && <CampoTexto etiqueta={apodos.etiqueta} ayuda={apodos.ayuda} valor={listaApodos} onCambio={setListaApodos} />}
      <BotonGrande
        texto={t.familiarGuardar}
        deshabilitado={ocupado}
        onPress={() => {
          setIntento(true);
          if (Object.keys(revisarFamiliar(datos)).length > 0) return;
          onGuardar({
            nombre_pila: datos.nombre_pila.trim(),
            parentesco: datos.parentesco.trim(),
            telefono: telefonoParaGuardar(datos.telefono),
            correo: datos.correo.trim(),
            ...(apodos
              ? {
                  apodos: listaApodos
                    .split(',')
                    .map(a => a.trim())
                    .filter(Boolean)
                    .slice(0, 5),
                }
              : {}),
          });
        }}
      />
      <BotonGrande texto={copy.comun.cancelar} variante="secundario" onPress={onCancelar} />
    </>
  );
}

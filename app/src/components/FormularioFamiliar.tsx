import { useState } from 'react';

import type { ContactoNuevo } from '../api/client';
import { copy } from '../copy/es-MX';
import { BotonGrande } from './BotonGrande';
import { CampoTexto } from './CampoTexto';

const t = copy.configuracion;
const VACIO: ContactoNuevo = { nombre_pila: '', parentesco: '', telefono: '', correo: '' };

/** Alta del primer familiar (caso C de docs/09): nombre, parentesco, teléfono y correo, con datos ficticios. */
export function FormularioFamiliar({
  ocupado,
  onGuardar,
  onCancelar,
}: {
  ocupado: boolean;
  onGuardar: (datos: ContactoNuevo) => void;
  onCancelar: () => void;
}) {
  const [datos, setDatos] = useState<ContactoNuevo>(VACIO);
  const incompleto = [datos.nombre_pila, datos.parentesco, datos.telefono, datos.correo].some(v => v.trim() === '');
  return (
    <>
      <CampoTexto
        etiqueta={t.familiarNombre}
        valor={datos.nombre_pila}
        onCambio={v => setDatos({ ...datos, nombre_pila: v })}
        autoCapitalize="words"
      />
      <CampoTexto etiqueta={t.familiarParentesco} valor={datos.parentesco} onCambio={v => setDatos({ ...datos, parentesco: v })} />
      <CampoTexto
        etiqueta={t.familiarTelefono}
        valor={datos.telefono}
        keyboardType="phone-pad"
        onCambio={v => setDatos({ ...datos, telefono: v })}
      />
      <CampoTexto
        etiqueta={t.familiarCorreo}
        ayuda={t.familiarAyuda}
        valor={datos.correo}
        keyboardType="email-address"
        autoCapitalize="none"
        onCambio={v => setDatos({ ...datos, correo: v })}
      />
      <BotonGrande
        texto={t.familiarGuardar}
        deshabilitado={ocupado || incompleto}
        onPress={() =>
          onGuardar({
            nombre_pila: datos.nombre_pila.trim(),
            parentesco: datos.parentesco.trim(),
            telefono: datos.telefono.trim(),
            correo: datos.correo.trim(),
          })
        }
      />
      <BotonGrande texto={copy.comun.cancelar} variante="secundario" onPress={onCancelar} />
    </>
  );
}

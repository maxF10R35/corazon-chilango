import { useState } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoTexto } from '../../components/CampoTexto';
import { errorDeTelefono, soloDigitos } from '../../components/FormularioFamiliar';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { copy } from '../../copy/es-MX';
import { mensajeDeError } from '../persona/permisos';

const t = copy.miTelefono;

/** Modo real (P24, #74): el familiar cambia su propio teléfono de contacto. Queda registrado, sin los números. */
export function MiTelefonoFamiliar() {
  const [telefono, setTelefono] = useState('');
  const [intento, setIntento] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const error = intento ? errorDeTelefono(telefono) : undefined;

  const guardar = async () => {
    setIntento(true);
    if (errorDeTelefono(telefono)) return;
    setOcupado(true);
    setAviso(null);
    try {
      await api.cuentas.cambiarTelefono(telefono);
      setAviso({ texto: t.listo, error: false });
      setTelefono('');
      setIntento(false);
    } catch (e) {
      setAviso({ texto: mensajeDeError(e), error: true });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Tarjeta ligera>
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      {aviso && (
        <Texto peso="negrita" accessibilityRole={aviso.error ? 'alert' : undefined} accessibilityLiveRegion="polite">
          {aviso.texto}
        </Texto>
      )}
      <CampoTexto
        etiqueta={t.titulo}
        ayuda={t.ayuda}
        placeholder={copy.configuracion.familiarTelefonoEjemplo}
        error={error}
        valor={telefono}
        onCambio={v => setTelefono(soloDigitos(v))}
        keyboardType="number-pad"
        maxLength={10}
      />
      <BotonGrande ligero texto={t.guardar} icono="content-save-outline" deshabilitado={ocupado} onPress={() => void guardar()} />
    </Tarjeta>
  );
}

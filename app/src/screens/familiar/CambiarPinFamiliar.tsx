import { useState } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { CampoClave } from '../../components/CampoClave';
import { Tarjeta } from '../../components/Tarjeta';
import { Texto } from '../../components/Texto';
import { ASSISTANT_NAME, copy, formatear } from '../../copy/es-MX';
import { mensajeDeCuenta } from '../cuentas/errores';
import { erroresDePin } from '../cuentas/RegistroPersona';

const t = copy.cuentas.cambiarPin;

/**
 * Modo real (P21, docs/04 §3 punto 8e, docs/03 caso 22): si la persona olvidó su PIN, su familiar principal le pone
 * uno nuevo. Queda quién y cuándo, y Cochi se lo dice a la persona en su siguiente plática.
 */
export function CambiarPinFamiliar({ personaId, nombre }: { personaId: string; nombre: string }) {
  const [abierto, setAbierto] = useState(false);
  const [pin, setPin] = useState('');
  const [repetido, setRepetido] = useState('');
  const [intento, setIntento] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const errores = intento ? erroresDePin(pin, repetido) : {};

  const guardar = async () => {
    setIntento(true);
    if (Object.values(erroresDePin(pin, repetido)).some(Boolean)) return;
    setOcupado(true);
    setAviso(null);
    try {
      await api.cuentas.cambiarPin(personaId, pin);
      setAviso({ texto: formatear(t.listo, { nombre }), error: false });
      setAbierto(false);
      setPin('');
      setRepetido('');
      setIntento(false);
    } catch (e) {
      setAviso({ texto: mensajeDeCuenta(e), error: true });
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Tarjeta ligera>
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {formatear(t.titulo, { nombre })}
      </Texto>
      <Texto>{formatear(t.intro, { nombre, asistente: ASSISTANT_NAME })}</Texto>
      {aviso && (
        <Texto peso="negrita" accessibilityRole={aviso.error ? 'alert' : undefined} accessibilityLiveRegion="polite">
          {aviso.texto}
        </Texto>
      )}
      {abierto ? (
        <>
          <CampoClave pin etiqueta={formatear(t.nuevo, { nombre })} error={errores.pin} valor={pin} onCambio={setPin} />
          <CampoClave pin etiqueta={copy.cuentas.pin.repetir} error={errores.repetido} valor={repetido} onCambio={setRepetido} />
          <BotonGrande ligero texto={t.guardar} icono="content-save-outline" deshabilitado={ocupado} onPress={() => void guardar()} />
          <BotonGrande ligero texto={copy.comun.cancelar} variante="secundario" onPress={() => setAbierto(false)} />
        </>
      ) : (
        <BotonGrande ligero texto={formatear(t.titulo, { nombre })} variante="secundario" icono="lock-reset" onPress={() => setAbierto(true)} />
      )}
    </Tarjeta>
  );
}

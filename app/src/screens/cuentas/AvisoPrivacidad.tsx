import { useState } from 'react';

import { api } from '../../api/client';
import { BotonGrande } from '../../components/BotonGrande';
import { Pantalla } from '../../components/Pantalla';
import { Tarjeta } from '../../components/Tarjeta';
import { TextoAviso } from '../../components/TextoAviso';
import { Texto } from '../../components/Texto';
import { copy } from '../../copy/es-MX';
import { useSesion } from '../../state/sesion';
import { mensajeDeCuenta } from './errores';

const t = copy.cuentas;

/**
 * Modo real (P21, docs/04 §3 punto 1f, docs/03 caso 20): quien entra sin haber aceptado la versión vigente del aviso
 * (p. ej. la persona que registró su cuidador) solo ve el aviso. «No acepto»: puede cerrar sesión.
 */
export function AvisoPrivacidad() {
  const { avisoAceptado, salir } = useSesion();
  const [noAcepto, setNoAcepto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const aceptar = async () => {
    setOcupado(true);
    setError(null);
    try {
      const { version } = await api.cuentas.aviso();
      await api.cuentas.aceptarAviso(version);
      avisoAceptado();
    } catch (e) {
      setError(mensajeDeCuenta(e));
      setOcupado(false);
    }
  };

  return (
    <Pantalla>
      <TextoAviso />
      {error && (
        <Tarjeta acento="accionBorde">
          <Texto peso="negrita" accessibilityRole="alert">
            {error}
          </Texto>
        </Tarjeta>
      )}
      {noAcepto ? (
        <Tarjeta acento="borde">
          <Texto peso="negrita" accessibilityLiveRegion="polite">
            {t.aviso.noAceptoDetalle}
          </Texto>
          <BotonGrande texto={t.aviso.acepto} icono="check" deshabilitado={ocupado} onPress={() => void aceptar()} />
          <BotonGrande texto={t.cerrar.boton} variante="secundario" icono="logout" onPress={salir} />
        </Tarjeta>
      ) : (
        <>
          <BotonGrande texto={t.aviso.acepto} icono="check" deshabilitado={ocupado} onPress={() => void aceptar()} />
          <BotonGrande texto={t.aviso.noAcepto} variante="secundario" icono="close" onPress={() => setNoAcepto(true)} />
        </>
      )}
    </Pantalla>
  );
}

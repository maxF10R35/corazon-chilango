import { useState } from 'react';
import { View } from 'react-native';

import { copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { BotonGrande } from './BotonGrande';
import { CampoTexto } from './CampoTexto';

const t = copy.cuentas.campos;
const DIGITOS_PIN = 8;

/** Solo dígitos, hasta 8: lo que se ve en el campo del PIN mientras se escribe. */
export function soloPin(escrito: string): string {
  return escrito.replace(/\D/g, '').slice(0, DIGITOS_PIN);
}

/**
 * PIN de 8 dígitos (persona mayor) o contraseña (familiares y Coordinación), P21. Oculto por omisión, con «Ver lo
 * que escribí» (≥ 56 dp). El PIN solo acepta números y usa el teclado numérico. Nunca se guarda en el teléfono.
 */
export function CampoClave({
  etiqueta,
  valor,
  onCambio,
  pin = false,
  ayuda,
  error,
}: {
  etiqueta: string;
  valor: string;
  onCambio: (valor: string) => void;
  pin?: boolean;
  ayuda?: string;
  error?: string;
}) {
  const tema = useTema();
  const [ver, setVer] = useState(false);
  return (
    <View style={{ gap: tema.espacios.xs }}>
      <CampoTexto
        etiqueta={etiqueta}
        ayuda={ayuda}
        error={error}
        valor={valor}
        onCambio={v => onCambio(pin ? soloPin(v) : v)}
        secureTextEntry={!ver}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        textContentType={pin ? 'oneTimeCode' : 'password'}
        keyboardType={pin ? 'number-pad' : 'default'}
        maxLength={pin ? DIGITOS_PIN : 128}
      />
      <BotonGrande
        texto={ver ? t.ocultarClave : t.verClave}
        etiqueta={formatear(ver ? t.ocultarClaveDe : t.verClaveDe, { campo: etiqueta })}
        variante="secundario"
        icono={ver ? 'eye-off-outline' : 'eye-outline'}
        onPress={() => setVer(v => !v)}
      />
    </View>
  );
}

import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Linking, Platform } from 'react-native';

import { copy } from '../copy/es-MX';
import { BotonGrande } from './BotonGrande';
import { Texto } from './Texto';

export const LINEA_DE_LA_VIDA = 'tel:8009112000';
/** Pulso lento (docs/04 §3, punto 5): escala 1 → 1.06, ciclo de 1.75 s; sin destellos ni cambios de color. */
export const PULSO = { escala: 1.06, cicloMs: 1750 } as const;

/**
 * «Hablar con alguien ahora» (D8): ancho completo, abre el marcador con la Línea de la Vida. Con «reducir
 * movimiento» no se anima. No llama solo: la persona confirma en su teléfono. La vibración única no va aquí sino
 * en la plática, cuando empieza el modo crisis: este botón también se dibuja después en Platicar.
 */
export function BotonCrisis() {
  const escala = useRef(new Animated.Value(1)).current;
  const [reducirMovimiento, setReducirMovimiento] = useState<boolean | null>(null);
  const [sinMarcador, setSinMarcador] = useState(false);

  useEffect(() => {
    let vigente = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(valor => vigente && setReducirMovimiento(valor))
      .catch(() => vigente && setReducirMovimiento(true)); // si no se sabe, sin animación
    const suscripcion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducirMovimiento);
    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, []);

  useEffect(() => {
    if (reducirMovimiento !== false) return;
    const mitad = (valor: number) =>
      Animated.timing(escala, {
        toValue: valor,
        duration: PULSO.cicloMs / 2,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: Platform.OS !== 'web',
      });
    const pulso = Animated.loop(Animated.sequence([mitad(PULSO.escala), mitad(1)]));
    pulso.start();
    return () => {
      pulso.stop();
      escala.setValue(1);
    };
  }, [reducirMovimiento, escala]);

  return (
    <>
      <Animated.View testID="boton-crisis" style={{ transform: [{ scale: escala }] }}>
        <BotonGrande
          texto={copy.fijos.botonCrisis}
          etiqueta={copy.crisis.etiqueta}
          variante="accion"
          icono="phone-in-talk"
          onPress={() => {
            setSinMarcador(false);
            Linking.openURL(LINEA_DE_LA_VIDA).catch(() => setSinMarcador(true));
          }}
        />
      </Animated.View>
      <Texto tamano="chico" peso="negrita" centrado>
        {sinMarcador ? copy.crisis.sinMarcador : copy.crisis.numero}
      </Texto>
    </>
  );
}

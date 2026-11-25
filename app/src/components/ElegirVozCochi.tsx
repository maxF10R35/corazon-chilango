import { useEffect } from 'react';
import { View } from 'react-native';

import { ASSISTANT_NAME, copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import {
  consultarVozDelServidor,
  elegirVozDeCochi,
  hablar,
  useVozDeCochiElegida,
  useVozDelServidor,
} from '../voz/voz';
import { Opcion } from './Opcion';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

const t = copy.ajustes.vozCochi;

/**
 * La voz de Cochi (P15): mujer («dora», por omisión) u hombre («alex»), las dos de Kokoro en nuestro servicio de
 * voz. Al elegir una, Cochi la dice. Solo aparece si el servicio tiene esas voces; con la voz del aparato no hay
 * qué elegir. La elección vive en la memoria de la app, como el interruptor «Voz de Cochi».
 */
export function ElegirVozCochi() {
  const tema = useTema();
  const servidor = useVozDelServidor();
  const elegida = useVozDeCochiElegida();

  useEffect(() => {
    void consultarVozDelServidor();
  }, []);

  const voces = (servidor?.vozDeCochi ? servidor.voces : []).filter(v => t.voces[v]);
  if (voces.length < 2) return null;
  return (
    <Tarjeta>
      <Texto peso="extra" accessibilityRole="header">
        {formatear(t.titulo, { asistente: ASSISTANT_NAME })}
      </Texto>
      <Texto>{t.intro}</Texto>
      <View accessibilityRole="radiogroup" style={{ gap: tema.espacios.s }}>
        {voces.map(v => (
          <Opcion
            key={v}
            texto={t.voces[v]}
            elegida={v === elegida}
            onElegir={() => {
              elegirVozDeCochi(v);
              hablar(formatear(t.muestra, { asistente: ASSISTANT_NAME }));
            }}
          />
        ))}
      </View>
    </Tarjeta>
  );
}

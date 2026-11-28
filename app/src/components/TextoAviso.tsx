import { View } from 'react-native';

import { APP_NAME, ASSISTANT_NAME, copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { BotonEscuchar } from './BotonEscuchar';
import { Tarjeta } from './Tarjeta';
import { Texto } from './Texto';

const t = copy.cuentas.aviso;

function parrafos(): { titulo: string; texto: string[] }[] {
  const valores = { asistente: ASSISTANT_NAME, app: APP_NAME };
  return t.secciones.map(s => ({ titulo: s.titulo, texto: s.parrafos.map(p => formatear(p, valores)) }));
}

/** El aviso de privacidad (P21, borrador 🔎 de docs/aviso_privacidad_borrador.md), con «Escuchar». */
export function TextoAviso() {
  const tema = useTema();
  const secciones = parrafos();
  const completo = secciones.map(s => `${s.titulo}. ${s.texto.join(' ')}`).join(' ');
  return (
    <View style={{ gap: tema.espacios.m }}>
      <Texto tamano="titulo" peso="extra" accessibilityRole="header">
        {t.titulo}
      </Texto>
      <Tarjeta acento="accionBorde">
        <Texto peso="negrita">{t.borrador}</Texto>
      </Tarjeta>
      <Texto>{t.leer}</Texto>
      <BotonEscuchar texto={completo} tema={t.temaEscuchar} />
      {secciones.map(s => (
        <View key={s.titulo} style={{ gap: tema.espacios.xs }}>
          <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
            {s.titulo}
          </Texto>
          {s.texto.map(p => (
            <Texto key={p}>{p}</Texto>
          ))}
        </View>
      ))}
    </View>
  );
}

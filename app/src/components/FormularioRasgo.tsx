import { useState } from 'react';
import { View } from 'react-native';

import type { CampoFicha } from '../api/client';
import { copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { BotonGrande } from './BotonGrande';
import { CampoTexto } from './CampoTexto';
import { Opcion } from './Opcion';
import { Texto } from './Texto';

/** Los 8 campos de la ficha (docs/09 §3), en el orden en que se ofrecen. */
export const CAMPOS_FICHA: CampoFicha[] = [
  'nombre_preferido',
  'trato',
  'estilo',
  'diccionario_personal',
  'temas_que_alegran',
  'temas_sensibles',
  'habitual',
  'preferencias',
];
const TRATOS = ['usted', 'tú'] as const;
const MAXIMO = 200;

/**
 * Agregar un rasgo a la ficha (P20, #44): primero se elige qué se quiere contar (un botón grande por campo, ≥ 56 dp) y
 * luego se escribe; «Cómo le hablo» se elige con dos botones. Lo usan la persona («Agregar algo», queda confirmado) y
 * su familiar principal («Proponer algo», espera el «Sí» de ella); cada pantalla pone sus textos.
 */
export function FormularioRasgo({
  campos,
  pregunta,
  ayuda,
  guardar,
  ocupado,
  onGuardar,
  onCancelar,
}: {
  campos: Record<string, string>;
  pregunta: string;
  ayuda: string;
  guardar: string;
  ocupado: boolean;
  onGuardar: (campo: CampoFicha, valor: string) => void;
  onCancelar: () => void;
}) {
  const tema = useTema();
  const [campo, setCampo] = useState<CampoFicha | null>(null);
  const [valor, setValor] = useState('');
  const elegir = (c: CampoFicha) => {
    if (c !== campo) setValor('');
    setCampo(c);
  };
  const listo = campo !== null && valor.trim() !== '';
  return (
    <View style={{ gap: tema.espacios.m }}>
      <Texto tamano="subtitulo" peso="extra" accessibilityRole="header">
        {pregunta}
      </Texto>
      <View accessibilityRole="radiogroup" accessibilityLabel={pregunta} style={{ gap: tema.espacios.s }}>
        {CAMPOS_FICHA.map(c => (
          <Opcion key={c} texto={campos[c] ?? c} elegida={campo === c} onElegir={() => elegir(c)} deshabilitada={ocupado} />
        ))}
      </View>
      {campo === 'trato' && (
        <View accessibilityRole="radiogroup" accessibilityLabel={campos.trato} style={{ gap: tema.espacios.s }}>
          <Texto peso="negrita">{campos.trato}</Texto>
          {TRATOS.map(tr => (
            <Opcion key={tr} texto={copy.ficha.tratos[tr]} elegida={valor === tr} onElegir={() => setValor(tr)} deshabilitada={ocupado} />
          ))}
        </View>
      )}
      {campo !== null && campo !== 'trato' && (
        <CampoTexto etiqueta={formatear(copy.ficha.escribir, { campo: campos[campo] ?? campo })} ayuda={ayuda} valor={valor} onCambio={setValor} maxLength={MAXIMO} autoCapitalize="sentences" />
      )}
      <BotonGrande texto={guardar} icono="content-save-outline" deshabilitado={ocupado || !listo} onPress={() => campo && onGuardar(campo, valor.trim())} />
      <BotonGrande texto={copy.comun.cancelar} variante="secundario" onPress={onCancelar} />
    </View>
  );
}

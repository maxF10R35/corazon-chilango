import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { copy, formatear } from '../copy/es-MX';
import { useTema } from '../theme/TemaContext';
import { BotonGrande } from './BotonGrande';
import { CampoTexto } from './CampoTexto';
import { Texto } from './Texto';

const t = copy.medicamentos;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** «HH:MM» más (o menos) `minutos`, dando la vuelta al día. */
export function moverHora(hora: string, minutos: number): string {
  const [h, m] = hora.split(':').map(Number);
  const total = (((h * 60 + m + minutos) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Lo escrito → «HH:MM» mientras se teclea (P20, #41): solo números, hasta cuatro, y los «:» se ponen solos (el teclado
 * numérico no los tiene). Si empieza con 3 a 9 es la hora de un dígito: «7» → «07».
 */
export function escribirHora(escrito: string): string {
  let digitos = escrito.replace(/\D/g, '');
  if (/^[3-9]/.test(digitos)) digitos = `0${digitos}`;
  digitos = digitos.slice(0, 4);
  return digitos.length > 2 ? `${digitos.slice(0, 2)}:${digitos.slice(2)}` : digitos;
}

/** El error de lo escrito, o `undefined` si es una hora válida. */
export function errorDeHora(texto: string): string | undefined {
  if (HORA.test(texto)) return undefined;
  return texto.length < 5 ? t.errores.horaIncompleta : t.errores.horaNoExiste;
}

/**
 * Elegir una hora (P19, P20 #41): se escribe a mano o se mueve con cuatro botones grandes (≥ 56 dp), las dos opciones
 * a la vista. `onCambio` solo recibe horas válidas; `onValidez` avisa si lo escrito todavía no es una hora, para que
 * la pantalla no guarde una hora distinta de la que se ve.
 */
export function SelectorHora({
  hora,
  onCambio,
  onValidez,
  ligero = false,
}: {
  hora: string;
  onCambio: (hora: string) => void;
  onValidez?: (valida: boolean) => void;
  ligero?: boolean;
}) {
  const tema = useTema();
  const [texto, setTexto] = useState(hora);
  const [salio, setSalio] = useState(false); // el error de una hora incompleta se muestra al salir del campo
  useEffect(() => {
    if (HORA.test(hora)) setTexto(hora); // los botones (o la pantalla) cambiaron la hora
  }, [hora]);

  const escribir = (escrito: string) => {
    const nuevo = escribirHora(escrito);
    setTexto(nuevo);
    const valida = HORA.test(nuevo);
    onValidez?.(valida);
    if (valida && nuevo !== hora) onCambio(nuevo);
  };
  const mover = (minutos: number) => {
    const nueva = moverHora(hora, minutos);
    setTexto(nueva);
    setSalio(false);
    onValidez?.(true);
    onCambio(nueva);
    AccessibilityInfo.announceForAccessibility(formatear(t.hora, { hora: nueva }));
  };

  const error = errorDeHora(texto);
  const visible = error && (salio || texto.length === 5) ? error : undefined;
  const fila = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: tema.espacios.s };
  return (
    <View style={{ gap: tema.espacios.s }}>
      <CampoTexto
        etiqueta={t.horaCampo}
        ayuda={t.horaCampoAyuda}
        error={visible}
        valor={texto}
        onCambio={escribir}
        onBlur={() => setSalio(true)}
        onFocus={() => setSalio(false)}
        keyboardType="number-pad"
        maxLength={5}
        placeholder={t.horaEjemplo}
      />
      <Texto color="textoSecundario">{t.horaBotones}</Texto>
      <View style={fila}>
        <BotonGrande texto={t.menosHora} etiqueta={t.menosHoraEtiqueta} variante="secundario" ligero={ligero} onPress={() => mover(-60)} />
        <BotonGrande texto={t.masHora} etiqueta={t.masHoraEtiqueta} variante="secundario" ligero={ligero} onPress={() => mover(60)} />
      </View>
      <View style={fila}>
        <BotonGrande texto={t.menosMinutos} etiqueta={t.menosMinutosEtiqueta} variante="secundario" ligero={ligero} onPress={() => mover(-15)} />
        <BotonGrande texto={t.masMinutos} etiqueta={t.masMinutosEtiqueta} variante="secundario" ligero={ligero} onPress={() => mover(15)} />
      </View>
    </View>
  );
}

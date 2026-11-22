import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import type { ReactElement } from 'react';
import { Linking, StyleSheet } from 'react-native';

import { BotonEscuchar } from '../src/components/BotonEscuchar';
import { BotonGrande } from '../src/components/BotonGrande';
import { BotonSOS } from '../src/components/BotonSOS';
import { ASPECTO_ESTADO, ChipEstado } from '../src/components/ChipEstado';
import { Encabezado } from '../src/components/Encabezado';
import { Leyenda } from '../src/components/Leyenda';
import { APP_NAME, ESTADOS_ALERTA, copy, formatear } from '../src/copy/es-MX';
import { ProveedorSesion } from '../src/state/sesion';
import { TACTIL_MINIMO, TACTIL_PERSONA_MAYOR } from '../src/theme';
import { ProveedorTema } from '../src/theme/TemaContext';

jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(() => Promise.resolve()) }));

const conTema = (elemento: ReactElement, escala: 'general' | 'personaMayor' = 'general') =>
  render(
    <ProveedorTema altoContraste={false} escala={escala}>
      {elemento}
    </ProveedorTema>,
  );

const altura = (etiqueta: string) => StyleSheet.flatten(screen.getByLabelText(etiqueta).props.style).minHeight;

beforeEach(() => jest.clearAllMocks());

describe('BotonGrande', () => {
  test('objetivo táctil ≥ 56 dp, etiqueta accesible y no responde deshabilitado', async () => {
    const onPress = jest.fn();
    await conTema(<BotonGrande texto="Guardar" onPress={onPress} deshabilitado />);
    expect(altura('Guardar')).toBeGreaterThanOrEqual(TACTIL_MINIMO);
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    await userEvent.setup().press(screen.getByLabelText('Guardar'));
    expect(onPress).not.toHaveBeenCalled();
  });

  test('en la escala de la persona mayor es más grande', async () => {
    await conTema(<BotonGrande texto="Entrar" onPress={jest.fn()} />, 'personaMayor');
    expect(altura('Entrar')).toBe(TACTIL_PERSONA_MAYOR);
  });
});

describe('BotonSOS', () => {
  test('abre el marcador con el 911 y avisa que la app no monitorea la llamada', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await conTema(<BotonSOS />);
    await userEvent.setup().press(screen.getByLabelText(copy.sos.etiqueta));
    expect(abrir).toHaveBeenCalledWith('tel:911');
    expect(screen.getByText(formatear(copy.sos.aviso, { app: APP_NAME }))).toBeOnTheScreen();
    expect(screen.queryByText(copy.sos.sinMarcador)).toBeNull();
  });

  test('si el teléfono no abre el marcador, le pide marcar el 911', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('sin marcador'));
    await conTema(<BotonSOS compacto />);
    await userEvent.setup().press(screen.getByLabelText(copy.sos.etiqueta));
    await waitFor(() => expect(screen.getByText(copy.sos.sinMarcador)).toBeOnTheScreen());
  });
});

describe('ChipEstado', () => {
  test('cada estado válido tiene su propio ícono', () => {
    const iconos = ESTADOS_ALERTA.map(estado => ASPECTO_ESTADO[estado].icono);
    expect(new Set(iconos).size).toBe(ESTADOS_ALERTA.length);
  });

  test.each(ESTADOS_ALERTA)('«%s» se muestra con texto y explicación para el lector', async estado => {
    await conTema(<ChipEstado estado={estado} conExplicacion />);
    expect(screen.getByText(estado)).toBeOnTheScreen();
    const etiqueta = formatear(copy.etiquetaEstado, { estado, explicacion: copy.estadosAlerta[estado] });
    expect(screen.getByLabelText(etiqueta)).toBeOnTheScreen();
  });
});

test('Leyenda muestra el texto fijo', async () => {
  await conTema(<Leyenda />);
  expect(screen.getByText('Resultado experimental. No es un diagnóstico.')).toBeOnTheScreen();
});

describe('BotonEscuchar', () => {
  test('lee el texto en español de México y se puede detener', async () => {
    const usuario = userEvent.setup();
    await conTema(<BotonEscuchar texto="Hola, Carmen" tema="saludo" />);
    await usuario.press(screen.getByLabelText(formatear(copy.escuchar.etiqueta, { tema: 'saludo' })));
    expect(Speech.speak).toHaveBeenCalledWith('Hola, Carmen', expect.objectContaining({ language: 'es-MX' }));
    await usuario.press(screen.getByLabelText(copy.escuchar.etiquetaDetener));
    expect(Speech.stop).toHaveBeenCalled();
    expect(screen.getByText(copy.escuchar.boton)).toBeOnTheScreen();
  });
});

describe('Encabezado', () => {
  test('el interruptor de alto contraste cambia de estado y el SOS está disponible', async () => {
    await render(
      <ProveedorSesion>
        <Encabezado />
      </ProveedorSesion>,
    );
    const interruptor = screen.getByRole('switch', { name: copy.encabezado.altoContraste });
    expect(interruptor).not.toBeChecked();
    await userEvent.setup().press(interruptor);
    expect(screen.getByRole('switch', { name: copy.encabezado.altoContraste })).toBeChecked();
    expect(screen.getByLabelText(copy.sos.etiqueta)).toBeOnTheScreen();
  });

  test('sin SOS cuando la vista no es de la persona mayor', async () => {
    await render(
      <ProveedorSesion>
        <Encabezado conSOS={false} />
      </ProveedorSesion>,
    );
    expect(screen.queryByLabelText(copy.sos.etiqueta)).toBeNull();
  });
});

import { render, screen, userEvent } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, Linking, Vibration } from 'react-native';

import type { ResumenPersona, UsuarioDemo } from '../src/api/client';
import { BannerAviso, textoDelBanner } from '../src/components/BannerAviso';
import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { ProveedorTema } from '../src/theme/TemaContext';
import { crearApiFalsa, persona } from './apiFalsa';

const t = copy.platicar;
const CARMEN: UsuarioDemo = { id: 'P-0012', rol: 'persona_mayor', etiqueta: 'Doña Carmen' };
const CALCIO: NonNullable<ResumenPersona['proximo_recordatorio']> = {
  medicamento_id: 2,
  medicamento: 'Calcio',
  hora: '19:30',
  cuando: '2026-11-23T19:30:00-06:00',
  es_hoy: true,
  confirmada: false,
};

function carmen(extra: Partial<ResumenPersona> = {}) {
  return persona('P-0012', 'Carmen', ['compartir_familiar', 'medicamentos', 'aviso_en_crisis'], {
    proximo_recordatorio: CALCIO,
    ...extra,
  });
}

async function abrir() {
  await render(
    <ProveedorSesion usuarioInicial={CARMEN}>
      <Navegacion />
    </ProveedorSesion>,
  );
  await screen.findByText(formatear(copy.inicio.saludo, { nombre: 'Carmen' }));
  return userEvent.setup();
}

beforeEach(() => {
  jest.restoreAllMocks();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

const a = copy.ajustes;

async function abrirAjustes(u: ReturnType<typeof userEvent.setup>) {
  await u.press(screen.getByLabelText(copy.navegacion.ajustes));
  await screen.findByLabelText(a.medicamentos); // solo está en Ajustes
}

test('pantalla A (P19, más simple): saludo, pregunta, «Toque y hable» y recordatorio con «Ya me la tomé»', async () => {
  const api = crearApiFalsa(carmen());
  const u = await abrir();
  expect(screen.getByText(t.pregunta)).toBeOnTheScreen();
  // Los permisos y «Dejar de compartir» se mudaron a Ajustes; el estado solo se ve en la plática.
  expect(screen.queryByText(t.estados.lista)).toBeNull();
  expect(screen.queryByText(a.chips.compartir_familiar)).toBeNull();
  expect(screen.queryByLabelText(a.dejarDeCompartir)).toBeNull();
  expect(screen.getByText('19:30 · Calcio')).toBeOnTheScreen();
  await u.press(screen.getByLabelText(formatear(t.yaMeLaTomeEtiqueta, { medicamento: 'Calcio' })));
  expect(api.cambios()).toEqual([{ metodo: 'POST', ruta: '/personas/P-0012/medicamentos/2/tomas', cuerpo: undefined }]);
  expect(await screen.findByText(t.confirmada)).toBeOnTheScreen();
  expect(screen.queryByLabelText(formatear(t.yaMeLaTomeEtiqueta, { medicamento: 'Calcio' }))).toBeNull();
});

test('si el próximo recordatorio es de mañana, no se puede confirmar hoy', async () => {
  crearApiFalsa(carmen({ proximo_recordatorio: { ...CALCIO, hora: '08:00', es_hoy: false } }));
  await abrir();
  expect(screen.getByText(t.manana)).toBeOnTheScreen();
  expect(screen.queryByText(t.yaMeLaTome)).toBeNull();
});

test('en Ajustes: sus permisos activos y «Dejar de compartir»', async () => {
  crearApiFalsa(carmen());
  const u = await abrir();
  await abrirAjustes(u);
  for (const chip of [a.chips.compartir_familiar, a.chips.medicamentos, a.chips.aviso_en_crisis]) {
    expect(await screen.findByText(chip)).toBeOnTheScreen();
  }
  expect(screen.getByLabelText(a.dejarDeCompartir)).toBeOnTheScreen();
});

test('sin permisos activos, Ajustes lo dice y no ofrece dejar de compartir', async () => {
  crearApiFalsa(carmen({ permisos_activos: [], proximo_recordatorio: null }));
  const u = await abrir();
  await abrirAjustes(u);
  expect(await screen.findByText(a.sinPermisos)).toBeOnTheScreen();
  expect(screen.queryByLabelText(a.dejarDeCompartir)).toBeNull();
});

test('«Toque y hable» abre la plática', async () => {
  crearApiFalsa(carmen());
  const u = await abrir();
  await u.press(screen.getByRole('button', { name: formatear(t.toqueEtiqueta, { asistente: 'Cochi' }) }));
  expect(screen.getByLabelText(copy.ajustes.volver)).toBeOnTheScreen();
});

test('dejar de compartir (desde Ajustes) en dos pasos y después elige conservar su historial', async () => {
  const api = crearApiFalsa(carmen());
  const u = await abrir();
  await abrirAjustes(u);
  await u.press(await screen.findByLabelText(a.dejarDeCompartir));
  expect(screen.getByText(copy.permisos.confirmarCompartir.mensaje)).toBeOnTheScreen();
  await u.press(screen.getByLabelText(copy.permisos.confirmarCompartir.confirmar));
  expect(await screen.findByText(copy.historial.preguntaTrasRevocar.mensaje)).toBeOnTheScreen();
  await u.press(screen.getByLabelText(copy.historial.preguntaTrasRevocar.cancelar));
  expect(api.cambios()).toEqual([
    { metodo: 'PUT', ruta: '/personas/P-0012/consentimientos/compartir_familiar', cuerpo: { vigente: false, confirmo_consecuencia: false } },
  ]);
  expect(screen.queryByLabelText(a.dejarDeCompartir)).toBeNull();
});

test('después de dejar de compartir puede borrar su historial, con segunda confirmación', async () => {
  const api = crearApiFalsa(carmen());
  const u = await abrir();
  await abrirAjustes(u);
  await u.press(await screen.findByLabelText(a.dejarDeCompartir));
  await u.press(screen.getByLabelText(copy.permisos.confirmarCompartir.confirmar));
  await u.press((await screen.findAllByLabelText(copy.historial.preguntaTrasRevocar.confirmar)).at(-1)!);
  expect(await screen.findByText(copy.historial.segundoPaso.mensaje)).toBeOnTheScreen();
  // En Ajustes también está el botón «Borrar mi historial»: el de la confirmación es el último.
  await u.press(screen.getAllByLabelText(copy.historial.segundoPaso.confirmar).at(-1)!);
  expect(api.cambios().at(-1)).toEqual({ metodo: 'DELETE', ruta: '/personas/P-0012/historial', cuerpo: undefined });
  expect(await screen.findByText(copy.historial.listo)).toBeOnTheScreen();
});

describe('botón de crisis (D8)', () => {
  const conR4 = () => {
    const datos = carmen();
    datos.alertas = [{ id: 7, persona_id: 'P-0012', regla: 'R4', nivel: 3, estado: 'Notificada', abierta: true }];
    return datos;
  };

  test('con una R4 abierta se queda en Platicar y abre la Línea de la Vida, sin volver a vibrar', async () => {
    const vibrar = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    const abrirUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    crearApiFalsa(conR4());
    const u = await abrir();
    await u.press(await screen.findByLabelText(copy.crisis.etiqueta));
    expect(abrirUrl).toHaveBeenCalledWith('tel:8009112000'); // Línea de la Vida, 800 911 2000
    expect(vibrar).not.toHaveBeenCalled(); // la vibración es al empezar la crisis en la plática
    expect(screen.getByText(copy.crisis.numero)).toBeOnTheScreen();
  });

  test('sin R4 abierta ni crisis en la sesión no aparece', async () => {
    crearApiFalsa(carmen());
    await abrir();
    expect(screen.queryByLabelText(copy.crisis.etiqueta)).toBeNull();
  });

  test('pulso lento solo si la persona no pidió reducir el movimiento', async () => {
    const bucle = jest.spyOn(Animated, 'loop');
    jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    crearApiFalsa(conR4());
    await abrir();
    await screen.findByLabelText(copy.crisis.etiqueta);
    expect(bucle).not.toHaveBeenCalled();
  });

  test('con movimiento permitido sí pulsa', async () => {
    const bucle = jest.spyOn(Animated, 'loop');
    jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    crearApiFalsa(conR4());
    await abrir();
    await screen.findByLabelText(copy.crisis.etiqueta);
    expect(bucle).toHaveBeenCalledTimes(1);
  });
});

describe('banner de aviso (docs/04 §4)', () => {
  test('R1 y R2 usan los textos fijos con el nombre del familiar', () => {
    expect(textoDelBanner({ regla: 'R1', para: 'familiar', nombre: 'Lucía' })).toBe(
      'Le avisamos a Lucía que le gustaría platicar.',
    );
    expect(textoDelBanner({ regla: 'R2', para: 'familiar', nombre: 'Ana' })).toBe(
      'Le avisamos a Ana para que se comunique con usted.',
    );
  });

  test('se puede cerrar', async () => {
    const cerrar = jest.fn();
    await render(
      <ProveedorTema altoContraste={false} escala="personaMayor">
        <BannerAviso aviso={{ regla: 'R1', para: 'familiar', nombre: 'Lucía' }} onCerrar={cerrar} />
      </ProveedorTema>,
    );
    await userEvent.setup().press(screen.getByLabelText(t.entendido));
    expect(cerrar).toHaveBeenCalled();
  });
});

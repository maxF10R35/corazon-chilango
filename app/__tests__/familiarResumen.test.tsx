import { act, render, screen, userEvent } from '@testing-library/react-native';
import { Linking } from 'react-native';

import type { PersonaDeFamiliar, UsuarioDemo } from '../src/api/client';
import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { REFRESCO_MS } from '../src/screens/familiar/ResumenFamiliar';
import { ProveedorSesion } from '../src/state/sesion';
import { CARMEN_DE_LUCIA, crearApiFamiliarFalsa, misDeCarmen, vista } from './apiFamiliarFalsa';

const f = copy.familiar;
const LUCIA: UsuarioDemo = { id: 'F-LUCIA', rol: 'familiar', etiqueta: 'Lucía (hija de Carmen)' };
const R2 = vista();

async function abrir(usuario: UsuarioDemo = LUCIA) {
  await render(
    <ProveedorSesion usuarioInicial={usuario}>
      <Navegacion />
    </ProveedorSesion>,
  );
  return userEvent.setup();
}

async function abrirResumen() {
  const u = await abrir();
  await u.press(await screen.findByLabelText(copy.navegacion.resumen));
  await screen.findByText(f.semana);
  return u;
}

describe('C · Resumen del principal', () => {
  test('leyenda fija, fila de 7 días sin confianza, resumen con confianza y los demás datos en frases', async () => {
    crearApiFamiliarFalsa({ alertas: [R2], pendientes: [3] });
    await abrirResumen();
    expect(screen.getByText(copy.comun.leyenda)).toBeOnTheScreen();
    expect(screen.getByLabelText('mar 17: Tranquilidad')).toBeOnTheScreen();
    expect(screen.getByLabelText('vie 20: Sin plática')).toBeOnTheScreen();
    expect(screen.getByLabelText('sáb 21: Señal inconclusa')).toBeOnTheScreen();
    expect(screen.getByText('Señales de tranquilidad en 3 de 7 días · confianza media')).toBeOnTheScreen();
    expect(screen.getByText('Días con plática: 6 de 7')).toBeOnTheScreen();
    expect(screen.getByText('Alertas pendientes: 1')).toBeOnTheScreen();
    expect(screen.getByText('La plática le ayudó en 1 de 2 pláticas')).toBeOnTheScreen();
    expect(screen.getByText('Menos días con señales de tranquilidad: 3 esta semana; de costumbre, 4.5.')).toBeOnTheScreen();
    expect(screen.getByText('Tomas confirmadas hoy: 1 de 2')).toBeOnTheScreen();
    expect(screen.getByText(formatear(f.ultimaPlatica, { fecha: 'lun 23' }))).toBeOnTheScreen();
  });

  test('nada de lo que corrigió la retroalimentación: sin porcentajes, puntajes, semáforo ni «monitoreo»', async () => {
    crearApiFamiliarFalsa();
    await abrirResumen();
    for (const prohibido of [/%/, /\/10/, /sem[aá]foro/i, /riesgo/i, /monitore/i, /en casa/i, /telemetr/i, /[óo]ptimo/i, /positividad/i]) {
      expect(screen.queryAllByText(prohibido)).toEqual([]);
    }
  });

  test('del malestar dice «mencionó», no «señales de»', async () => {
    const lineaBase = { disponible: true, cambios: [{ senal: 'malestar_fisico', esta_semana: 2, habitual: 0.5, cambio: 'mas' as const }] };
    crearApiFamiliarFalsa({ mis: { 'P-0012': { ...misDeCarmen(), lineaBase } } });
    await abrirResumen();
    expect(screen.getByText('Más días en que mencionó algún malestar: 2 esta semana; de costumbre, 0.5.')).toBeOnTheScreen();
  });

  test('«le ayudó en 0 de 1 plática», en singular', async () => {
    crearApiFamiliarFalsa({ mis: { 'P-0012': { ...misDeCarmen(), evolucion: { ayudo: 0, de: 1 } } } });
    await abrirResumen();
    expect(screen.getByText('La plática le ayudó en 0 de 1 plática')).toBeOnTheScreen();
  });

  test('«Llamar a Carmen» abre el marcador con su teléfono ficticio', async () => {
    const abrirUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    crearApiFamiliarFalsa();
    const u = await abrirResumen();
    await u.press(screen.getByRole('button', { name: formatear(f.llamarEtiqueta, { nombre: 'Carmen', telefono: '+52 55 0000 0012' }) }));
    expect(abrirUrl).toHaveBeenCalledWith('tel:+525500000012');
  });

  test('sin el permiso de medicamentos no aparecen las tomas; sin 14 días, la comparación lo dice', async () => {
    crearApiFamiliarFalsa({
      mis: { 'P-0012': { ...misDeCarmen(), medicamentos: null, lineaBase: { disponible: false, cambios: [] }, evolucion: { ayudo: 0, de: 0 } } },
    });
    await abrirResumen();
    expect(screen.queryByText(/Tomas confirmadas/)).toBeNull();
    expect(screen.getByText(f.habitualPronto)).toBeOnTheScreen();
    expect(screen.queryByText(/La plática le ayudó/)).toBeNull();
  });

  test('un error real del servidor no se esconde como «sin permiso»: se ve el error', async () => {
    crearApiFamiliarFalsa({ fallaMedicamentos: true });
    const u = await abrir();
    await u.press(await screen.findByLabelText(copy.navegacion.resumen));
    expect(await screen.findByText(copy.errores.desconocido)).toBeOnTheScreen();
  });

  test('«Solicitar apoyo humano» con un aviso abierto: confirma y avisa que Coordinación ya lo tiene', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ alertas: [R2] });
    const u = await abrirResumen();
    await u.press(screen.getByLabelText(f.apoyo));
    expect(screen.getByText(formatear(f.apoyoConfirmar.mensaje, { nombre: 'Carmen' }))).toBeOnTheScreen();
    await u.press(screen.getByLabelText(f.apoyoConfirmar.confirmar));
    expect(await screen.findByText(f.apoyoListo)).toBeOnTheScreen();
    expect(llamadas.filter(l => l.metodo === 'POST')).toEqual([{ metodo: 'POST', ruta: '/personas/P-0012/apoyo-humano' }]);
  });

  test('sin aviso abierto el botón está deshabilitado y dice por qué', async () => {
    crearApiFamiliarFalsa();
    await abrirResumen();
    expect(screen.getByRole('button', { name: f.apoyo })).toBeDisabled();
    expect(screen.getByText(f.apoyoSinAlerta)).toBeOnTheScreen();
  });

  test('si la persona no autorizó el aviso a Coordinación, lo explica', async () => {
    crearApiFamiliarFalsa({ alertas: [R2], apoyo: 409 });
    const u = await abrirResumen();
    await u.press(screen.getByLabelText(f.apoyo));
    await u.press(screen.getByLabelText(f.apoyoConfirmar.confirmar));
    expect(await screen.findByText(formatear(f.apoyoNoSePudo, { nombre: 'Carmen' }))).toBeOnTheScreen();
  });

  test('se actualiza cada 30 s mientras está a la vista', async () => {
    jest.useFakeTimers();
    try {
      const { llamadas } = crearApiFamiliarFalsa();
      await render(
        <ProveedorSesion usuarioInicial={LUCIA}>
          <Navegacion />
        </ProveedorSesion>,
      );
      const u = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      await u.press(await screen.findByLabelText(copy.navegacion.resumen));
      await screen.findByText(f.semana);
      const antes = llamadas.filter(l => l.ruta === '/mis/tendencia/P-0012').length;
      await act(async () => {
        jest.advanceTimersByTime(REFRESCO_MS);
      });
      expect(llamadas.filter(l => l.ruta === '/mis/tendencia/P-0012').length).toBe(antes + 1);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('quién ve qué (docs/03)', () => {
  const persona = (cambios: Partial<PersonaDeFamiliar>): PersonaDeFamiliar => ({ ...CARMEN_DE_LUCIA, ...cambios });

  test('un familiar alterno solo tiene Alertas (sin Resumen ni Contactos)', async () => {
    crearApiFamiliarFalsa({ personas: [persona({ orden: 2, principal: false, telefono: null })] });
    await abrir({ id: 'F-JORGE', rol: 'familiar', etiqueta: 'Jorge' });
    expect(await screen.findByLabelText(copy.navegacion.alertas)).toBeOnTheScreen();
    expect(screen.queryByLabelText(copy.navegacion.resumen)).toBeNull();
    expect(screen.queryByLabelText(copy.navegacion.contactos)).toBeNull();
  });

  test.each([
    ['solicitud pendiente', { estado_vinculo: 'solicitud_pendiente', orden: null, principal: false }, f.pendiente],
    ['contacto que aún no tiene acceso', { estado_vinculo: 'aceptado', orden: null, principal: false }, 'Ya está en la lista de Carmen. Cuando le dé acceso, lo verá aquí.'],
    ['revocación', { aviso: { tipo: 'revocacion', fecha: '2026-11-23T09:00:00-06:00' } }, 'Carmen dejó de compartir el 23 de noviembre de 2026.'],
    [
      'permiso vencido',
      { aviso: { tipo: 'permiso_vencido', fecha: '2026-11-08T09:00:00-06:00' } },
      'El permiso de Carmen para compartir con usted venció el 8 de noviembre de 2026. Solo Carmen puede renovarlo: en su app, Ajustes → Permisos → «Compartir con mi familia».',
    ],
  ] as const)('%s: solo el aviso, sin pestañas ni datos', async (_caso, cambios, texto) => {
    const { llamadas } = crearApiFamiliarFalsa({ personas: [persona(cambios as Partial<PersonaDeFamiliar>)] });
    await abrir();
    expect(await screen.findByText(texto)).toBeOnTheScreen();
    expect(screen.queryByLabelText(copy.navegacion.alertas)).toBeNull();
    expect(llamadas.some(l => l.ruta.startsWith('/mis/'))).toBe(false);
  });

  test('si acompaña a varias personas, primero elige a quién ver y puede cambiar desde Cuenta', async () => {
    crearApiFamiliarFalsa({
      personas: [CARMEN_DE_LUCIA, persona({ persona_id: 'P-0099', alias: 'Don Beto', nombre_pila: 'Alberto', principal: false, orden: 2 })],
    });
    const u = await abrir();
    expect(await screen.findByText(f.elegirPersona)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(formatear(f.verA, { alias: 'Doña Carmen' })));
    await u.press(await screen.findByLabelText(copy.navegacion.cuenta));
    await u.press(screen.getByLabelText(f.cambiarPersona));
    expect(await screen.findByText(f.elegirPersona)).toBeOnTheScreen();
  });
});

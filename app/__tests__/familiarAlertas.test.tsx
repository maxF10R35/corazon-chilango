import { render, screen, userEvent } from '@testing-library/react-native';

import type { PersonaDeFamiliar, UsuarioDemo } from '../src/api/client';
import { tiempoDe } from '../src/copy/alertas';
import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';
import { CARMEN_DE_LUCIA, crearApiFamiliarFalsa, vista } from './apiFamiliarFalsa';

const a = copy.alertas;
const ANA: UsuarioDemo = { id: 'F-ANA', rol: 'familiar', etiqueta: 'Ana' };
const MOTIVO_R2 = a.motivos.R2;

async function abrir() {
  await render(
    <ProveedorSesion usuarioInicial={ANA}>
      <Navegacion />
    </ProveedorSesion>,
  );
  return userEvent.setup();
}

async function abrirDetalle(motivo: string = MOTIVO_R2) {
  const u = await abrir();
  await u.press(await screen.findByLabelText(formatear(a.verAlerta, { motivo })));
  await screen.findByText(a.historial);
  return u;
}

describe('B · lista de alertas', () => {
  test('fecha, motivo en lenguaje simple, nivel sin nombres internos, estado con ícono, responsable y tiempo', async () => {
    crearApiFamiliarFalsa({ alertas: [vista()] });
    await abrir();
    expect(await screen.findByText(MOTIVO_R2)).toBeOnTheScreen();
    expect(screen.getByText('23 nov, 09:00')).toBeOnTheScreen();
    expect(screen.getByText(copy.niveles[2])).toBeOnTheScreen();
    expect(screen.getByText('Notificada')).toBeOnTheScreen();
    expect(screen.getByText('La tiene: Ana')).toBeOnTheScreen();
    expect(screen.getByText('Vence en 6 h')).toBeOnTheScreen();
    expect(screen.queryByText(/desesperad|colapso|nivel 2/i)).toBeNull();
  });

  test('cuando pasó a otra persona lo dice, con la hora', async () => {
    crearApiFamiliarFalsa({
      alertas: [vista({ estado: 'Sin respuesta', responsable: { tipo: 'familiar', id: 'F-MARCO', nombre: 'Marco' }, inicio_responsable: '2026-11-23T15:00:00-06:00', segundos_restantes: 18000 })],
    });
    await abrir();
    expect(await screen.findByText('Se avisó a Marco el 23 nov, 15:00.')).toBeOnTheScreen();
    expect(screen.getByText('La tiene: Marco')).toBeOnTheScreen();
  });

  test('sin alertas lo dice', async () => {
    crearApiFamiliarFalsa();
    await abrir();
    expect(await screen.findByText(formatear(a.vacio, { nombre: 'Carmen' }))).toBeOnTheScreen();
  });
});

describe('detalle', () => {
  test('al entrar se abre una sola vez (Notificada → En revisión)', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ alertas: [vista()] });
    await abrirDetalle();
    expect(await screen.findByText('En revisión')).toBeOnTheScreen();
    expect(llamadas.filter(l => l.ruta === '/alertas/3/abrir')).toHaveLength(1);
  });

  test('no la abre si no le toca (p. ej. ya está en revisión)', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ alertas: [vista({ estado: 'En revisión', acciones_permitidas: ['llame', 'visite', 'descarte', 'no_puedo_atender'] })] });
    await abrirDetalle();
    expect(llamadas.filter(l => l.ruta.endsWith('/abrir'))).toEqual([]);
  });

  test('«Llamé» con nota queda registrado y la alerta se ve cerrada', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ alertas: [vista()] });
    const u = await abrirDetalle();
    await u.type(screen.getByLabelText(a.nota), 'Ya hablé con mi mamá.');
    await u.press(screen.getByRole('button', { name: a.tiposAccion.llame }));
    expect(llamadas.find(l => l.ruta === '/alertas/3/accion')?.cuerpo).toEqual({ tipo: 'llame', nota: 'Ya hablé con mi mamá.' });
    expect(await screen.findByText(a.registrado)).toBeOnTheScreen();
    expect(screen.getByText(a.cerradaLectura)).toBeOnTheScreen();
    expect(screen.getByText(/Ana: Llamé — «Ya hablé con mi mamá\.»/)).toBeOnTheScreen();
  });

  test('«Descarté» exige escribir el motivo', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ alertas: [vista()] });
    const u = await abrirDetalle();
    expect(screen.getByRole('button', { name: a.tiposAccion.descarte })).toBeDisabled();
    expect(screen.getByText(a.notaFalta)).toBeOnTheScreen();
    await u.type(screen.getByLabelText(a.nota), 'Ya estaba conmigo.');
    await u.press(screen.getByRole('button', { name: a.tiposAccion.descarte }));
    await u.press(screen.getByLabelText(a.descarteConfirmar.confirmar));
    expect(llamadas.find(l => l.ruta === '/alertas/3/accion')?.cuerpo).toEqual({ tipo: 'descarte', nota: 'Ya estaba conmigo.' });
  });

  test('#69 · «Descarté» avisa que cierra la alerta y, si puede, sugiere «No puedo atender»; con «Cancelar» no registra nada', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ alertas: [vista()] });
    const u = await abrirDetalle();
    await u.type(screen.getByLabelText(a.nota), 'No puedo');
    await u.press(screen.getByRole('button', { name: a.tiposAccion.descarte }));
    expect(screen.getByText(`${a.descarteConfirmar.mensaje} ${a.descarteSiNoPuede}`)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(a.descarteConfirmar.cancelar));
    expect(llamadas.filter(l => l.ruta === '/alertas/3/accion')).toEqual([]);
  });

  test('#69 · sin «No puedo atender» disponible, la confirmación de «Descarté» no lo sugiere', async () => {
    crearApiFamiliarFalsa({ alertas: [vista({ acciones_permitidas: ['llame', 'visite', 'descarte'] })] });
    const u = await abrirDetalle();
    await u.type(screen.getByLabelText(a.nota), 'Ya estaba conmigo.');
    await u.press(screen.getByRole('button', { name: a.tiposAccion.descarte }));
    expect(screen.getByText(a.descarteConfirmar.mensaje)).toBeOnTheScreen();
    expect(screen.queryByText(new RegExp(a.descarteSiNoPuede))).toBeNull();
  });

  test('#69 · quien la recibió sin tenerla asignada también ve «No puedo atender», con su propio aviso', async () => {
    const { llamadas } = crearApiFamiliarFalsa({
      alertas: [vista({ estado: 'Pendiente de seguimiento humano', responsable: { tipo: 'coordinacion', id: 'C-COY01', nombre: 'Coordinación' }, acciones_permitidas: ['llame', 'visite', 'descarte', 'no_puedo_atender'] })],
    });
    const u = await abrirDetalle();
    await u.press(screen.getByRole('button', { name: a.tiposAccion.no_puedo_atender }));
    expect(screen.getByText(a.noPuedoSinTenerla.mensaje)).toBeOnTheScreen();
    expect(screen.queryByText(a.noPuedoConfirmar.mensaje)).toBeNull();
    await u.press(screen.getByLabelText(a.noPuedoSinTenerla.confirmar));
    expect(llamadas.find(l => l.ruta === '/alertas/3/accion')?.cuerpo).toEqual({ tipo: 'no_puedo_atender' });
  });

  test('«No puedo atender» pide confirmar y deja la alerta en solo lectura', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ alertas: [vista()] });
    const u = await abrirDetalle();
    await u.press(screen.getByRole('button', { name: a.tiposAccion.no_puedo_atender }));
    expect(screen.getByText(a.noPuedoConfirmar.mensaje)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(a.noPuedoConfirmar.confirmar));
    expect(llamadas.find(l => l.ruta === '/alertas/3/accion')?.cuerpo).toEqual({ tipo: 'no_puedo_atender' });
    expect(await screen.findByText(a.soloLectura)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: a.tiposAccion.llame })).toBeNull();
  });

  test('el historial dice quién hizo qué, sin IDs ni motivos internos', async () => {
    crearApiFamiliarFalsa({
      alertas: [vista()],
      detalles: {
        3: {
          eventos: [
            { fecha: '2026-11-23T09:00:00-06:00', de_estado: null, a_estado: 'Nueva', motivo: 'Regla R2', actor_id: 'sistema', actor_tipo: 'sistema', actor_nombre: null },
            { fecha: '2026-11-23T09:00:00-06:00', de_estado: 'Nueva', a_estado: 'Notificada', motivo: null, actor_id: 'sistema', actor_tipo: 'sistema', actor_nombre: null },
          ],
          acciones: [],
        },
      },
    });
    await abrirDetalle();
    expect(screen.getByText('23 nov, 09:00 · Aviso automático: Nueva')).toBeOnTheScreen();
    expect(screen.queryByText(/Regla R2|F-ANA|sistema/)).toBeNull();
  });
});

describe('alerta R4 (8d)', () => {
  const R4 = vista({ id: 7, regla: 'R4', nivel: 3, motivo_cierre: null });

  test('«Conviene que hoy le llame», la guía con su nombre y «Llamar»', async () => {
    crearApiFamiliarFalsa({ alertas: [R4] });
    await abrirDetalle(a.motivos.R4);
    expect(screen.getByText(a.r4Titulo)).toBeOnTheScreen();
    expect(screen.getByText(formatear(a.r4Guia, { nombre: 'Carmen' }))).toBeOnTheScreen();
    expect(screen.getByText(copy.niveles[3])).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: formatear(copy.familiar.llamarEtiqueta, { nombre: 'Carmen', telefono: '55 0000 0012' }) })).toBeOnTheScreen();
  });

  test('en R4 inminente, «Pendiente de seguimiento humano» no dice que nadie de la familia respondió (P09)', async () => {
    const inminente = vista({
      id: 8,
      regla: 'R4',
      nivel: 4,
      estado: 'Pendiente de seguimiento humano',
      responsable: { tipo: 'coordinacion', id: 'C-COY01', nombre: 'Coordinación' },
      acciones_permitidas: ['llame', 'visite', 'descarte'], // en Pendiente ya no se «abre»
    });
    crearApiFamiliarFalsa({ alertas: [inminente] });
    await abrirDetalle(a.motivos.R4);
    const estado = (explicacion: string) =>
      formatear(copy.etiquetaEstado, { estado: 'Pendiente de seguimiento humano', explicacion });
    expect(screen.getAllByLabelText(estado(copy.pendienteInminente)).length).toBeGreaterThan(0);
    expect(screen.queryAllByLabelText(estado(copy.estadosAlerta['Pendiente de seguimiento humano']))).toHaveLength(0);
  });

  test('tras revocar se ve solo el aviso y la R4 que recibió', async () => {
    const revocada: PersonaDeFamiliar = { ...CARMEN_DE_LUCIA, aviso: { tipo: 'revocacion', fecha: '2026-11-23T09:00:00-06:00' } };
    crearApiFamiliarFalsa({ personas: [revocada], alertas: [R4, vista({ id: 4, regla: 'R1', nivel: 1 })] });
    const u = await abrir();
    expect(await screen.findByText('Carmen dejó de compartir el 23 de noviembre de 2026.')).toBeOnTheScreen();
    expect(screen.queryByText(a.motivos.R1)).toBeNull();
    await u.press(screen.getByLabelText(formatear(a.verAlerta, { motivo: a.motivos.R4 })));
    expect(await screen.findByText(a.r4TrasRevocar)).toBeOnTheScreen();
  });
});

describe('textos de tiempo', () => {
  test.each([
    [21600, 'Vence en 6 h'],
    [5400, 'Vence en 1 h 30 min'],
    [2400, 'Vence en 40 min'],
    [0, a.vencio],
  ])('%i s → «%s»', (segundos, texto) => {
    expect(tiempoDe(vista({ segundos_restantes: segundos }))).toBe(texto);
  });

  test('cerrada: «Se cerró el…»', () => {
    expect(tiempoDe(vista({ abierta: false, estado: 'Atendida', cerrada_en: '2026-11-23T10:00:00-06:00' }))).toBe(
      'Se cerró el 23 de noviembre de 2026',
    );
  });
});

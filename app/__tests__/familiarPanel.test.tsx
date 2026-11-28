import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import type { MedicamentoVista, PersonaDeFamiliar, UsuarioDemo } from '../src/api/client';
import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { REFRESCO_MS } from '../src/screens/familiar/PanelFamiliar';
import { ProveedorSesion } from '../src/state/sesion';
import { CARMEN_DE_LUCIA, crearApiFamiliarFalsa, misDeCarmen, vista } from './apiFamiliarFalsa';

const f = copy.familiar;
const p = copy.panelFamiliar;
const ev = copy.eventos;
const LUCIA: UsuarioDemo = { id: 'F-LUCIA', rol: 'familiar', etiqueta: 'Lucía (hija de Carmen)' };
const R2 = vista();
const PROHIBIDOS = [/%/, /\/10/, /sem[aá]foro/i, /riesgo/i, /monitore/i, /en casa/i, /telemetr/i, /[óo]ptimo/i, /positividad/i, /puntaje/i];

const semana = (desde: string, hasta: string) => formatear(p.senales.semanaEtiqueta, { desde, hasta });
const verTexto = (titulo: string) => formatear(p.verTextoDe, { titulo });

async function abrir(usuario: UsuarioDemo = LUCIA) {
  await render(
    <ProveedorSesion usuarioInicial={usuario}>
      <Navegacion />
    </ProveedorSesion>,
  );
  return userEvent.setup();
}

async function abrirPanel() {
  const u = await abrir();
  await u.press(await screen.findByLabelText(copy.navegacion.panelFamiliar));
  await screen.findByText(p.senales.titulo);
  return u;
}

describe('C · Panel del principal (P19, antes «Resumen»)', () => {
  test('leyenda fija, 2 semanas de inicio y una fila por semana; el resumen de esta semana lleva la confianza', async () => {
    crearApiFamiliarFalsa({ alertas: [R2], pendientes: [3] });
    await abrirPanel();
    expect(screen.getByText(copy.comun.leyenda)).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: p.dosSemanas })).toBeChecked();
    expect(screen.getByRole('radio', { name: p.cuatroSemanas })).not.toBeChecked();
    expect(screen.getByLabelText(semana('17 nov', '23 nov'))).toBeOnTheScreen();
    expect(screen.getByLabelText(semana('10 nov', '16 nov'))).toBeOnTheScreen();
    expect(screen.queryByLabelText(semana('3 nov', '9 nov'))).toBeNull();
    expect(screen.getByText('Señales de tranquilidad en 3 de 7 días · confianza media')).toBeOnTheScreen();
    expect(screen.getByText('Alertas pendientes: 1')).toBeOnTheScreen();
    expect(screen.getByText(formatear(f.ultimaPlatica, { fecha: 'lun 23' }))).toBeOnTheScreen();
  });

  test('señales por día: tocar una semana abre cada día con su palabra; «Ver en texto» las abre todas', async () => {
    crearApiFamiliarFalsa();
    const u = await abrirPanel();
    expect(screen.queryByLabelText('mar 17: Tranquilidad')).toBeNull();
    await u.press(screen.getByLabelText(semana('17 nov', '23 nov')));
    expect(screen.getByLabelText('mar 17: Tranquilidad')).toBeOnTheScreen();
    expect(screen.getByLabelText('vie 20: Sin plática')).toBeOnTheScreen();
    expect(screen.getByLabelText('sáb 21: Señal inconclusa')).toBeOnTheScreen();
    expect(screen.queryByLabelText('dom 15: Soledad')).toBeNull();
    await u.press(screen.getByLabelText(verTexto(p.senales.titulo)));
    expect(screen.getByLabelText('dom 15: Soledad')).toBeOnTheScreen();
    expect(screen.getByLabelText('vie 13: Sin plática')).toBeOnTheScreen();
    await u.press(screen.getByLabelText(formatear(p.ocultarTextoDe, { titulo: p.senales.titulo })));
    expect(screen.queryByLabelText('mar 17: Tranquilidad')).toBeNull();
  });

  test('con 4 semanas pide 28 días y 4 semanas, sin recargar lo demás', async () => {
    const { llamadas } = crearApiFamiliarFalsa();
    const u = await abrirPanel();
    const tendenciaAntes = llamadas.filter(l => l.ruta === '/mis/tendencia/P-0012').length;
    await u.press(screen.getByRole('radio', { name: p.cuatroSemanas }));
    expect(await screen.findByLabelText(semana('27 oct', '2 nov'))).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: p.cuatroSemanas })).toBeChecked();
    expect(llamadas.map(l => l.ruta)).toEqual(expect.arrayContaining(['/mis/senales/P-0012?dias=28', '/mis/continuidad-semanal/P-0012?semanas=4']));
    expect(screen.getAllByText(formatear(p.continuidad.valor, { dias: 6, de: 7 }))).toHaveLength(3);
    expect(screen.getByText(formatear(p.continuidad.valor, { dias: 4, de: 7 }))).toBeOnTheScreen();
    expect(llamadas.filter(l => l.ruta === '/mis/tendencia/P-0012').length).toBe(tendenciaAntes);
  });

  test('días con plática por semana: una barra por semana con su valor; al tocarla, la frase', async () => {
    crearApiFamiliarFalsa();
    const u = await abrirPanel();
    const frase = 'Del 10 nov al 16 nov platicó 4 de 7 días.';
    expect(screen.getByText('6 de 7 días')).toBeOnTheScreen();
    expect(screen.getByText('4 de 7 días')).toBeOnTheScreen();
    expect(screen.queryByText(frase)).toBeNull();
    await u.press(screen.getByLabelText('Del 10 nov al 16 nov: platicó 4 de 7 días'));
    expect(screen.getByText(frase)).toBeOnTheScreen();
    await u.press(screen.getByLabelText(verTexto(p.continuidad.titulo)));
    expect(screen.getByText('Del 17 nov al 23 nov platicó 6 de 7 días.')).toBeOnTheScreen();
  });

  test('comparado con su semana habitual: barra llena y de contorno con su valor; al tocar, la frase de siempre', async () => {
    crearApiFamiliarFalsa();
    const u = await abrirPanel();
    const frase = 'Menos días con señales de tranquilidad: 3 esta semana; de costumbre, 4.5.';
    expect(screen.getByText('Esta semana: 3 días')).toBeOnTheScreen();
    expect(screen.getByText('Su semana habitual: 4.5 días')).toBeOnTheScreen();
    expect(screen.queryByText(frase)).toBeNull();
    await u.press(screen.getByLabelText(frase));
    expect(screen.getByText(frase)).toBeOnTheScreen();
  });

  test('del malestar dice «mencionó», no «señales de»; 1 día va en singular', async () => {
    const lineaBase = { disponible: true, cambios: [{ senal: 'malestar_fisico', esta_semana: 1, habitual: 0.5, cambio: 'mas' as const }] };
    crearApiFamiliarFalsa({ mis: { 'P-0012': { ...misDeCarmen(), lineaBase } } });
    const u = await abrirPanel();
    expect(screen.getByText('Algún malestar')).toBeOnTheScreen();
    expect(screen.getByText('Esta semana: 1 día')).toBeOnTheScreen();
    await u.press(screen.getByLabelText(verTexto(f.habitual)));
    expect(screen.getByText('Más días en que mencionó algún malestar: 1 esta semana; de costumbre, 0.5.')).toBeOnTheScreen();
  });

  test('la plática le ayudó: una casilla por plática y la frase; en singular con una sola', async () => {
    crearApiFamiliarFalsa();
    await abrirPanel();
    expect(screen.getByText('La plática le ayudó en 1 de 2 pláticas')).toBeOnTheScreen();
    expect(screen.getByLabelText('La plática le ayudó en 1 de 2 pláticas')).toBeOnTheScreen(); // la gráfica de casillas
  });

  test('«le ayudó en 0 de 1 plática», en singular; sin pláticas difíciles, lo dice', async () => {
    crearApiFamiliarFalsa({ mis: { 'P-0012': { ...misDeCarmen(), evolucion: { ayudo: 0, de: 1 } } } });
    await abrirPanel();
    expect(screen.getByText('La plática le ayudó en 0 de 1 plática')).toBeOnTheScreen();
  });

  test('nada de lo que corrigió la retroalimentación, ni con todo el texto abierto', async () => {
    crearApiFamiliarFalsa();
    const u = await abrirPanel();
    for (const titulo of [p.senales.titulo, p.continuidad.titulo, f.habitual]) await u.press(screen.getByLabelText(verTexto(titulo)));
    for (const prohibido of PROHIBIDOS) expect(screen.queryAllByText(prohibido)).toEqual([]);
  });

  test('«Llamar a Carmen» abre el marcador con su teléfono ficticio', async () => {
    const abrirUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    crearApiFamiliarFalsa();
    const u = await abrirPanel();
    await u.press(screen.getByRole('button', { name: formatear(f.llamarEtiqueta, { nombre: 'Carmen', telefono: '+52 55 0000 0012' }) }));
    expect(abrirUrl).toHaveBeenCalledWith('tel:+525500000012');
  });

  test('sin el permiso de medicamentos no hay tomas ni «Proponer»; sin 14 días, la comparación lo dice', async () => {
    crearApiFamiliarFalsa({
      mis: { 'P-0012': { ...misDeCarmen(), medicamentos: null, lineaBase: { disponible: false, cambios: [] }, evolucion: { ayudo: 0, de: 0 } } },
    });
    await abrirPanel();
    expect(screen.queryByText(/Tomas confirmadas/)).toBeNull();
    expect(screen.queryByLabelText(p.medicamentos.proponer)).toBeNull();
    expect(screen.getByText(f.habitualPronto)).toBeOnTheScreen();
    expect(screen.getByText(p.ayudo.sinDatos)).toBeOnTheScreen();
  });

  test('un error real del servidor no se esconde como «sin permiso»: se ve el error', async () => {
    crearApiFamiliarFalsa({ fallaMedicamentos: true });
    const u = await abrir();
    await u.press(await screen.findByLabelText(copy.navegacion.panelFamiliar));
    expect(await screen.findByText(copy.errores.desconocido)).toBeOnTheScreen();
  });

  test('«Solicitar apoyo humano» con un aviso abierto: confirma y avisa que Coordinación ya lo tiene', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ alertas: [R2] });
    const u = await abrirPanel();
    await u.press(screen.getByLabelText(f.apoyo));
    expect(screen.getByText(formatear(f.apoyoConfirmar.mensaje, { nombre: 'Carmen' }))).toBeOnTheScreen();
    await u.press(screen.getByLabelText(f.apoyoConfirmar.confirmar));
    expect(await screen.findByText(f.apoyoListo)).toBeOnTheScreen();
    expect(llamadas.filter(l => l.metodo === 'POST')).toEqual([{ metodo: 'POST', ruta: '/personas/P-0012/apoyo-humano' }]);
  });

  test('sin aviso abierto el botón está deshabilitado y dice por qué', async () => {
    crearApiFamiliarFalsa();
    await abrirPanel();
    expect(screen.getByRole('button', { name: f.apoyo })).toBeDisabled();
    expect(screen.getByText(f.apoyoSinAlerta)).toBeOnTheScreen();
  });

  test('si la persona no autorizó el aviso a Coordinación, lo explica', async () => {
    crearApiFamiliarFalsa({ alertas: [R2], apoyo: 409 });
    const u = await abrirPanel();
    await u.press(screen.getByLabelText(f.apoyo));
    await u.press(screen.getByLabelText(f.apoyoConfirmar.confirmar));
    expect(await screen.findByText(formatear(f.apoyoNoSePudo, { nombre: 'Carmen' }))).toBeOnTheScreen();
  });

  test('se actualiza cada 30 s mientras está a la vista, también las gráficas del periodo', async () => {
    jest.useFakeTimers();
    try {
      const { llamadas } = crearApiFamiliarFalsa();
      await render(
        <ProveedorSesion usuarioInicial={LUCIA}>
          <Navegacion />
        </ProveedorSesion>,
      );
      const u = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      await u.press(await screen.findByLabelText(copy.navegacion.panelFamiliar));
      await screen.findByText(p.senales.titulo);
      const contar = (ruta: string) => llamadas.filter(l => l.ruta === ruta).length;
      const antes = [contar('/mis/tendencia/P-0012'), contar('/mis/senales/P-0012?dias=14')];
      await act(async () => {
        jest.advanceTimersByTime(REFRESCO_MS);
      });
      expect([contar('/mis/tendencia/P-0012'), contar('/mis/senales/P-0012?dias=14')]).toEqual([antes[0] + 1, antes[1] + 1]);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Medicamentos en el panel y «Proponer un medicamento» (P19)', () => {
  const CALCIO: MedicamentoVista = { id: 2, nombre: 'Calcio', hora: '19:30', activo: true, estado: 'activo', propuesto_por: null };
  const conMedicamentos = () => {
    const mis = misDeCarmen();
    mis.medicamentos = { medicamentos: [{ ...CALCIO }], hoy: { confirmadas: 1, programadas: 2 } };
    return { 'P-0012': mis };
  };

  test('el panel muestra las tomas de hoy y sus medicamentos', async () => {
    crearApiFamiliarFalsa({ mis: conMedicamentos() });
    await abrirPanel();
    expect(screen.getByText('Tomas confirmadas hoy: 1 de 2')).toBeOnTheScreen();
    expect(screen.getByText('19:30 · Calcio')).toBeOnTheScreen();
  });

  test('propone nombre y hora con botones grandes; queda en espera de que Carmen lo confirme', async () => {
    const { llamadas } = crearApiFamiliarFalsa({ mis: conMedicamentos() });
    const u = await abrirPanel();
    await u.press(screen.getByLabelText(p.medicamentos.proponer));
    expect(await screen.findByText(formatear(copy.proponerMedicamento.intro, { nombre: 'Carmen' }))).toBeOnTheScreen();
    await u.type(screen.getByLabelText(copy.medicamentos.nombre), 'Metformina');
    for (let i = 0; i < 6; i++) await u.press(screen.getByLabelText(copy.medicamentos.masHoraEtiqueta));
    await u.press(screen.getByLabelText(copy.proponerMedicamento.enviar));
    expect(
      await screen.findByText(formatear(copy.proponerMedicamento.listo, { medicamento: 'Metformina', hora: '14:00', nombre: 'Carmen' })),
    ).toBeOnTheScreen();
    expect(llamadas).toContainEqual({ metodo: 'POST', ruta: '/personas/P-0012/medicamentos', cuerpo: { nombre: 'Metformina', hora: '14:00' } });
    await u.press(screen.getByLabelText(copy.ajustes.volver));
    expect(
      await screen.findByText(formatear(p.medicamentos.enEspera, { nombre: 'Carmen', medicamento: 'Metformina', hora: '14:00' })),
    ).toBeOnTheScreen();
    expect(screen.queryByText('14:00 · Metformina')).toBeNull(); // todavía no está en sus recordatorios
  });

  test('si escribe la dosis, pide solo el nombre', async () => {
    crearApiFamiliarFalsa({ mis: conMedicamentos() });
    const u = await abrirPanel();
    await u.press(screen.getByLabelText(p.medicamentos.proponer));
    await u.type(await screen.findByLabelText(copy.medicamentos.nombre), 'Losartán 50 mg');
    await u.press(screen.getByLabelText(copy.proponerMedicamento.enviar));
    expect(await screen.findByText(copy.medicamentos.errores.dosis)).toBeOnTheScreen();
  });
});

describe('«Eventos de Carmen» (P19)', () => {
  async function abrirEventos() {
    const u = await abrirPanel();
    await u.press(screen.getByLabelText(formatear(p.eventos, { nombre: 'Carmen' })));
    await screen.findByText(formatear(ev.titulo, { nombre: 'Carmen' }));
    return u;
  }

  test('día por día, con hora y frase; con la leyenda fija; sin texto de las pláticas', async () => {
    crearApiFamiliarFalsa();
    await abrirEventos();
    expect(screen.getByText(copy.comun.leyenda)).toBeOnTheScreen();
    expect(screen.getByText('lun 23 nov')).toBeOnTheScreen();
    expect(screen.getByText('vie 20 nov')).toBeOnTheScreen();
    for (const etiqueta of [
      '19:31 · Confirmó la toma de Calcio',
      '09:12 · Platicó · señales de tranquilidad, confianza alta',
      '18:40 · Lucía llamó · Varias pláticas con señales de soledad o tristeza',
      '18:40 · Varias pláticas con señales de soledad o tristeza · Atendida · Lucía',
      '18:00 · Varias pláticas con señales de soledad o tristeza · Notificada',
      '10:00 · Platicó · señal inconclusa',
      '09:00 · Activó «Recordatorios de medicamentos»',
      'Sin plática',
      '12:00 · Jorge (sobrino) quedó en su lista de contactos',
      '08:30 · Platicó · Carmen dijo que no era así',
    ]) {
      expect(screen.getByLabelText(etiqueta)).toBeOnTheScreen();
    }
    for (const prohibido of PROHIBIDOS) expect(screen.queryAllByText(prohibido)).toEqual([]);
  });

  test('los filtros dejan ver solo un tipo; «Medicamentos» solo con ese permiso', async () => {
    crearApiFamiliarFalsa();
    const u = await abrirEventos();
    await u.press(screen.getByLabelText(formatear(ev.filtroEtiqueta, { filtro: ev.filtros.alerta })));
    expect(screen.getByLabelText('18:00 · Varias pláticas con señales de soledad o tristeza · Notificada')).toBeOnTheScreen();
    expect(screen.queryByLabelText('19:31 · Confirmó la toma de Calcio')).toBeNull();
    expect(screen.queryByLabelText('Sin plática')).toBeNull();
    await u.press(screen.getByLabelText(formatear(ev.filtroEtiqueta, { filtro: ev.filtros.medicamento })));
    expect(screen.getByLabelText('19:31 · Confirmó la toma de Calcio')).toBeOnTheScreen();
    expect(screen.queryByLabelText('09:12 · Platicó · señales de tranquilidad, confianza alta')).toBeNull();
  });

  test('sin el permiso de medicamentos no aparece ese filtro', async () => {
    const mis = misDeCarmen();
    mis.eventos = { con_medicamentos: false, eventos: mis.eventos.eventos.filter(e => e.tipo !== 'medicamento') };
    crearApiFamiliarFalsa({ mis: { 'P-0012': mis } });
    await abrirEventos();
    expect(screen.queryByLabelText(formatear(ev.filtroEtiqueta, { filtro: ev.filtros.medicamento }))).toBeNull();
  });

  test('con 4 semanas pide 28 días', async () => {
    const { llamadas } = crearApiFamiliarFalsa();
    const u = await abrirEventos();
    await u.press(screen.getByRole('radio', { name: p.cuatroSemanas }));
    await waitFor(() => expect(llamadas.map(l => l.ruta)).toContain('/mis/eventos/P-0012?dias=28'));
  });
});

describe('quién ve qué (docs/03)', () => {
  const persona = (cambios: Partial<PersonaDeFamiliar>): PersonaDeFamiliar => ({ ...CARMEN_DE_LUCIA, ...cambios });

  test('un familiar alterno solo tiene Alertas (sin Panel ni Contactos)', async () => {
    crearApiFamiliarFalsa({ personas: [persona({ orden: 2, principal: false, telefono: null })] });
    await abrir({ id: 'F-JORGE', rol: 'familiar', etiqueta: 'Jorge' });
    expect(await screen.findByLabelText(copy.navegacion.alertas)).toBeOnTheScreen();
    expect(screen.queryByLabelText(copy.navegacion.panelFamiliar)).toBeNull();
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

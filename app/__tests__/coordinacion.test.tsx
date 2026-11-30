/**
 * P09 paso D: Coordinación (docs/03, docs/04 §3 punto 9, docs/05 escenarios 2 y 9). Lista de pendientes con R4
 * inminente arriba y su contador, aviso de horario y «no es de emergencia», detalle con intento, atendida,
 * descartada y «Registré llamada al 911» (con domicilio) solo en nivel 4. Nunca pide señales ni tendencia.
 */
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import type { DetalleAlerta, IndicadoresCoordinacion, VistaAlerta } from '../src/api/client';
import { copy, formatear } from '../src/copy/es-MX';
import { Navegacion } from '../src/navigation/Navegacion';
import { ProveedorSesion } from '../src/state/sesion';

const c = copy.coordinacion;
const COORDINACION = {
  id: 'C-COY01',
  rol: 'coordinacion' as const,
  etiqueta: 'Coordinación CC',
};
const ACCIONES = ['llame', 'visite', 'descarte', 'intento_contacto'];

const base = (extra: Partial<VistaAlerta>): VistaAlerta => ({
  id: 1,
  persona_id: 'P-0007',
  persona_alias: 'Don Luis',
  persona_nombre_pila: 'Luis',
  regla: 'R2',
  nivel: 2,
  estado: 'Pendiente de seguimiento humano',
  abierta: true,
  responsable: { tipo: 'coordinacion', id: 'C-COY01', nombre: 'Coordinación' },
  recibieron: [
    { id: 'F-ANA', nombre: 'Ana' },
    { id: 'F-MARCO', nombre: 'Marco' },
  ],
  creada_en: '2026-11-23T09:00:00-06:00',
  inicio_responsable: '2026-11-23T20:00:00-06:00',
  vence_en: '2026-11-24T00:00:00-06:00',
  segundos_restantes: 4 * 3600,
  cerrada_en: null,
  cerrada_por: null,
  motivo_cierre: null,
  acciones_permitidas: ACCIONES,
  contacto_solicitado: null,
  telefono: '5500000007',
  intentos: 0,
  ...extra,
});

let r2: VistaAlerta;
let r4: VistaAlerta;
let alertas: VistaAlerta[];
let perfil: Record<string, unknown>;
const sinNivel = { '1': null, '2': null, '3': null, '4': null };
let indicadores: IndicadoresCoordinacion = {
  dias: 28,
  minimo: 5,
  atendidas_en_plazo: { total: null, por_nivel: sinNivel, por_semana: [null, null, null, null] },
  tiempo_medio_cierre_min: { total: null, por_nivel: sinNivel, por_semana: [null, null, null, null] },
  llegan_a_coordinacion: { total: null, por_nivel: sinNivel, por_semana: [null, null, null, null] },
};
type Llamada = {
  metodo: string;
  ruta: string;
  usuario?: string;
  cuerpo?: { tipo: string; nota?: string };
};
let llamadas: Llamada[];

function responder(estado: number, cuerpo: unknown): Response {
  const copia = JSON.parse(JSON.stringify(cuerpo ?? null));
  return { ok: estado < 300, status: estado, json: async () => copia } as Response;
}

const detalle = (alerta: VistaAlerta): DetalleAlerta => ({
  ...alerta,
  eventos: [
    {
      fecha: alerta.creada_en,
      de_estado: null,
      a_estado: 'Nueva',
      actor_id: 'sistema',
      actor_tipo: 'sistema',
      actor_nombre: null,
      motivo: null,
    },
    {
      fecha: alerta.inicio_responsable,
      de_estado: 'Sin respuesta',
      a_estado: 'Pendiente de seguimiento humano',
      actor_id: 'sistema',
      actor_tipo: 'sistema',
      actor_nombre: null,
      motivo: null,
    },
  ],
  acciones: [],
});

const fetchFalso = jest.fn(async (url: string, opciones: RequestInit = {}) => {
  const ruta = url.replace(/^https?:\/\/[^/]+/, '');
  const metodo = opciones.method ?? 'GET';
  const usuario = (opciones.headers as Record<string, string> | undefined)?.['X-Demo-User'];
  const cuerpo = opciones.body ? JSON.parse(opciones.body as string) : undefined;
  llamadas.push({ metodo, ruta, usuario, cuerpo });
  if (metodo === 'GET' && ruta === '/alertas')
    return responder(200, { alertas: alertas.filter(a => a.abierta) });
  if (metodo === 'GET' && ruta === '/coordinacion') return responder(200, perfil);
  if (metodo === 'GET' && ruta === '/coordinacion/indicadores') return responder(200, indicadores);
  const id = Number(ruta.match(/^\/alertas\/(\d+)/)?.[1]);
  const alerta = alertas.find(a => a.id === id);
  if (alerta && metodo === 'GET' && ruta === `/alertas/${id}`) {
    return alerta.abierta
      ? responder(200, detalle(alerta))
      : responder(403, { detail: 'Esta alerta no le llegó.' });
  }
  if (alerta && metodo === 'POST' && ruta === `/alertas/${id}/accion`) {
    const { tipo } = cuerpo as { tipo: string };
    if (tipo === 'intento_contacto') alerta.intentos = (alerta.intentos ?? 0) + 1;
    if (tipo === 'llame' || tipo === 'descarte') {
      Object.assign(alerta, {
        abierta: false,
        estado: tipo === 'llame' ? 'Atendida' : 'Descartada',
        cerrada_en: '2026-11-23T20:00:00-06:00',
        cerrada_por: 'C-COY01',
        acciones_permitidas: [],
        segundos_restantes: null,
      });
    }
    return responder(201, alerta);
  }
  throw new TypeError(`sin ruta simulada: ${metodo} ${ruta}`);
});

beforeEach(() => {
  r2 = base({});
  r4 = base({
    id: 2,
    persona_id: 'P-0031',
    persona_alias: 'Don Frank',
    persona_nombre_pila: 'Frank',
    regla: 'R4',
    nivel: 4,
    inicio_responsable: '2026-11-23T09:00:00-06:00',
    segundos_restantes: 12 * 60,
    telefono: '5500000031',
    domicilio_emergencia: 'Calle Ficticia 123, Coyoacán',
    intentos: 1,
    acciones_permitidas: [...ACCIONES, 'llamo_911'],
  });
  alertas = [r4, r2]; // como las ordena la API: abiertas y de nivel más alto primero
  perfil = {
    id: 'C-COY01',
    nombre: 'Coordinación CC',
    horario: [
      ...[1, 2, 3, 4, 5].map(dia => ({ dia, desde: '09:00', hasta: '18:00' })),
      { dia: 6, desde: '10:00', hasta: '15:00' },
      { dia: 7, desde: null, hasta: null },
    ],
    en_horario: false,
    abre_en: '2026-11-24T09:00:00-06:00',
  };
  llamadas = [];
  fetchFalso.mockClear();
  global.fetch = fetchFalso as unknown as typeof fetch;
});

async function abrir() {
  await render(
    <ProveedorSesion usuarioInicial={COORDINACION}>
      <Navegacion />
    </ProveedorSesion>,
  );
  await screen.findByText(c.titulo);
  return userEvent.setup();
}

async function abrirDetalle(usuario: ReturnType<typeof userEvent.setup>, nombre: string) {
  await usuario.press(await screen.findByLabelText(formatear(c.abrirEtiqueta, { nombre })));
  await screen.findByText(c.queHizo);
}

test('la lista: R4 inminente arriba con su contador de minutos y los datos que Coordinación sí ve', async () => {
  await abrir();
  const personas = await screen.findAllByText(/^(Frank|Luis) · P-00/);
  expect(personas.map(n => n.props.children)).toEqual([
    formatear(c.persona, { nombre: 'Frank', id: 'P-0031' }),
    formatear(c.persona, { nombre: 'Luis', id: 'P-0007' }),
  ]);
  expect(screen.getByText(formatear(c.quedan, { min: 12 }))).toBeOnTheScreen();
  expect(screen.getByText(copy.niveles[4])).toBeOnTheScreen();
  expect(screen.getByText(copy.alertas.motivos.R4)).toBeOnTheScreen();

  expect(screen.getByText(copy.niveles[2])).toBeOnTheScreen();
  expect(screen.getByText(copy.alertas.motivos.R2)).toBeOnTheScreen();
  expect(screen.getByText(formatear(copy.alertas.venceEn, { tiempo: '4 h' }))).toBeOnTheScreen();
  expect(
    screen.getByText(formatear(c.telefono, { telefono: '55 0000 0007' })),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(formatear(c.pendienteDesde, { fecha: '23 nov, 20:00' })),
  ).toBeOnTheScreen();
  expect(screen.getByText(c.sinIntentos)).toBeOnTheScreen();
  expect(screen.getByText(c.unIntento)).toBeOnTheScreen();
});

test('la lista avisa el horario de cobertura, que no es de emergencia y si ahora está fuera de horario', async () => {
  await abrir();
  expect(await screen.findByText(c.noEsEmergencia)).toBeOnTheScreen();
  expect(
    screen.getByText(
      formatear(c.tramo, { dias: 'Lunes a viernes', desde: '9:00', hasta: '18:00' }),
    ),
  ).toBeOnTheScreen();
  expect(
    screen.getByText(formatear(c.tramo, { dias: 'Sábado', desde: '10:00', hasta: '15:00' })),
  ).toBeOnTheScreen();
  expect(screen.getByText(formatear(c.sinServicio, { dias: 'Domingo' }))).toBeOnTheScreen();
  expect(screen.getByText(formatear(c.fuera, { cuando: 'mar 24 nov, 09:00' }))).toBeOnTheScreen();
});

test('dentro de horario lo dice', async () => {
  perfil = { ...perfil, en_horario: true, abre_en: null };
  await abrir();
  expect(await screen.findByText(c.dentro)).toBeOnTheScreen();
});

test('sin pendientes lo dice', async () => {
  alertas = [];
  await abrir();
  expect(await screen.findByText(c.vacio)).toBeOnTheScreen();
});

test('si el plazo de una R4 inminente ya venció, cuenta los minutos desde entonces', async () => {
  r4.segundos_restantes = -5 * 60;
  await abrir();
  expect(await screen.findByText(formatear(c.vencioHace, { min: 5 }))).toBeOnTheScreen();
});

test('Coordinación nunca pide señales, tendencia, ficha ni historial', async () => {
  const usuario = await abrir();
  await abrirDetalle(usuario, 'Luis');
  const prohibidas = llamadas.filter(l => /\/mis\/|\/senales|\/ficha|\/personas\//.test(l.ruta));
  expect(prohibidas).toEqual([]);
  expect(llamadas.every(l => l.usuario === 'C-COY01')).toBe(true);
  expect(screen.queryByText(copy.comun.leyenda)).toBeNull();
});

test('detalle R2: llamar, historial y sin domicilio ni 911', async () => {
  const abrirUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const usuario = await abrir();
  await abrirDetalle(usuario, 'Luis');
  expect(screen.getByText(formatear(c.idSeudonimo, { id: 'P-0007' }))).toBeOnTheScreen();
  expect(screen.getByText(c.noEsEmergencia)).toBeOnTheScreen();
  expect(screen.queryByText(c.domicilio)).toBeNull();
  expect(screen.queryByLabelText(c.llamo911)).toBeNull();
  expect(screen.getByText(copy.alertas.historial)).toBeOnTheScreen();

  await usuario.press(
    screen.getByLabelText(
      formatear(copy.familiar.llamarEtiqueta, { nombre: 'Luis', telefono: '55 0000 0007' }),
    ),
  );
  expect(abrirUrl).toHaveBeenCalledWith('tel:5500000007');
  abrirUrl.mockRestore();
});

test('un intento de contacto no cierra la alerta y suma al conteo', async () => {
  const usuario = await abrir();
  await abrirDetalle(usuario, 'Luis');
  await usuario.press(screen.getByLabelText(c.intento));
  expect(await screen.findByText(c.intentoRegistrado)).toBeOnTheScreen();
  expect(llamadas.find(l => l.metodo === 'POST')?.cuerpo).toEqual({ tipo: 'intento_contacto' });
  expect(await screen.findByText(c.unIntento)).toBeOnTheScreen();
  expect(screen.getByText(c.queHizo)).toBeOnTheScreen();
});

test('«Atendida» pide la nota y cierra la alerta: Escenario 2, paso 6', async () => {
  const usuario = await abrir();
  await abrirDetalle(usuario, 'Luis');
  expect(screen.getByLabelText(c.atendida)).toBeDisabled();
  expect(screen.getByLabelText(c.descartada)).toBeDisabled();
  expect(screen.getByText(c.notaFalta)).toBeOnTheScreen();

  const nota = 'Llamé a Don Luis, platicamos; su sobrino lo visitará el sábado';
  await usuario.type(screen.getByLabelText(c.nota), nota);
  await usuario.press(screen.getByLabelText(c.atendida));
  expect(
    await screen.findByText(
      formatear(c.cerrada, { nombre: 'Luis', estado: 'Atendida', fecha: '23 nov, 20:00' }),
    ),
  ).toBeOnTheScreen();
  expect(llamadas.find(l => l.metodo === 'POST')?.cuerpo).toEqual({ tipo: 'llame', nota });
  expect(llamadas.filter(l => l.ruta === '/alertas/1' && l.metodo === 'GET')).toHaveLength(1); // no la vuelve a pedir: ya no la ve

  await usuario.press(screen.getByLabelText(c.volver));
  expect(
    await screen.findByText(formatear(c.persona, { nombre: 'Frank', id: 'P-0031' })),
  ).toBeOnTheScreen();
  await waitFor(() =>
    expect(screen.queryByText(formatear(c.persona, { nombre: 'Luis', id: 'P-0007' }))).toBeNull(),
  );
});

test('«Descartada» con motivo también la cierra', async () => {
  const usuario = await abrir();
  await abrirDetalle(usuario, 'Luis');
  await usuario.type(screen.getByLabelText(c.nota), 'Su sobrino ya estaba con él');
  await usuario.press(screen.getByLabelText(c.descartada));
  expect(
    await screen.findByText(
      formatear(c.cerrada, { nombre: 'Luis', estado: 'Descartada', fecha: '23 nov, 20:00' }),
    ),
  ).toBeOnTheScreen();
  expect(llamadas.find(l => l.metodo === 'POST')?.cuerpo).toEqual({
    tipo: 'descarte',
    nota: 'Su sobrino ya estaba con él',
  });
});

test('R4 inminente: guía, domicilio de emergencia y «Registré llamada al 911» con confirmación (no cierra)', async () => {
  const usuario = await abrir();
  await abrirDetalle(usuario, 'Frank');
  expect(screen.getByRole('header', { name: c.inminenteTitulo })).toBeOnTheScreen();
  expect(screen.getByText(formatear(c.inminenteGuia, { nombre: 'Frank' }))).toBeOnTheScreen();
  expect(screen.getByText(c.domicilio)).toBeOnTheScreen();
  expect(screen.getByText('Calle Ficticia 123, Coyoacán')).toBeOnTheScreen();
  expect(screen.getAllByText(formatear(c.quedan, { min: 12 })).length).toBeGreaterThan(0);
  const estado = (explicacion: string) =>
    formatear(copy.etiquetaEstado, { estado: 'Pendiente de seguimiento humano', explicacion });
  expect(screen.getByLabelText(estado(copy.pendienteInminente))).toBeOnTheScreen(); // no «nadie de la familia respondió»
  expect(screen.queryByLabelText(estado(copy.estadosAlerta['Pendiente de seguimiento humano']))).toBeNull();

  await usuario.press(screen.getByLabelText(c.llamo911));
  expect(await screen.findByText(c.llamo911Confirmar.titulo)).toBeOnTheScreen();
  await usuario.press(screen.getByLabelText(c.llamo911Confirmar.cancelar));
  expect(llamadas.some(l => l.metodo === 'POST')).toBe(false);

  await usuario.press(screen.getByLabelText(c.llamo911));
  await usuario.press(await screen.findByLabelText(c.llamo911Confirmar.confirmar));
  expect(await screen.findByText(c.llamadaRegistrada)).toBeOnTheScreen();
  expect(llamadas.find(l => l.metodo === 'POST')?.cuerpo).toEqual({ tipo: 'llamo_911' });
  expect(screen.getByText(c.queHizo)).toBeOnTheScreen(); // sigue abierta
});

test('si la API no permite una acción, el botón no aparece', async () => {
  r2.acciones_permitidas = ['intento_contacto'];
  const usuario = await abrir();
  await abrirDetalle(usuario, 'Luis');
  expect(screen.getByLabelText(c.intento)).toBeOnTheScreen();
  expect(screen.queryByLabelText(c.atendida)).toBeNull();
  expect(screen.queryByLabelText(c.descartada)).toBeNull();
});

test('el horario solo junta días seguidos con las mismas horas', () => {
  const { tramosDeHorario } = jest.requireActual<typeof import('../src/screens/coordinacion/coordinacion')>(
    '../src/screens/coordinacion/coordinacion',
  );
  expect(
    tramosDeHorario([
      { dia: 3, desde: '09:00', hasta: '18:00' },
      { dia: 1, desde: '09:00', hasta: '18:00' },
    ]),
  ).toEqual([
    formatear(c.tramo, { dias: 'Lunes', desde: '9:00', hasta: '18:00' }),
    formatear(c.tramo, { dias: 'Miércoles', desde: '9:00', hasta: '18:00' }),
  ]);
});

test('#70 · si la R4 alta pasó a la familia, la tarjeta dice a quién y cuándo, sin el plazo del familiar', async () => {
  alertas = [
    base({
      regla: 'R4',
      nivel: 3,
      estado: 'Sin respuesta',
      responsable: { tipo: 'familiar', id: 'F-ANA', nombre: 'Ana' },
      inicio_responsable: '2026-11-23T10:30:00-06:00',
      segundos_restantes: 1800,
    }),
  ];
  await abrir();
  expect(
    await screen.findByText(formatear(c.laTieneLaFamilia, { nombre: 'Ana', fecha: '23 nov, 10:30' })),
  ).toBeOnTheScreen();
  expect(screen.queryByText(/^Pendiente desde/)).toBeNull();
  expect(screen.queryByText(formatear(copy.alertas.venceEn, { tiempo: '30 min' }))).toBeNull();
});


describe('P24 · indicadores (pieza 4 del docente) y orden por vencimiento', () => {
  const ind = c.indicadores;

  test('las tres tarjetas arriba, con su cifra, esta semana y por nivel; con pocas alertas lo dice', async () => {
    indicadores = {
      ...indicadores,
      atendidas_en_plazo: { total: 0.8, por_nivel: { ...sinNivel, '2': 0.75 }, por_semana: [1, null, null, null] },
      tiempo_medio_cierre_min: { total: 270, por_nivel: sinNivel, por_semana: [null, null, null, null] },
    };
    await abrir();
    expect(await screen.findByText(ind.titulo)).toBeOnTheScreen();
    expect(screen.getByText(formatear(ind.porcentaje, { valor: 80 }))).toBeOnTheScreen();
    expect(screen.getByText(formatear(ind.estaSemana, { valor: formatear(ind.porcentaje, { valor: 100 }) }))).toBeOnTheScreen();
    expect(screen.getByText(formatear(ind.porNivel, { nivel: copy.niveles[2], valor: formatear(ind.porcentaje, { valor: 75 }) }))).toBeOnTheScreen();
    expect(screen.getByText('4 h 30 min')).toBeOnTheScreen();
    expect(screen.getByText(ind.pocas)).toBeOnTheScreen(); // llegan a Coordinación: menos de 5 alertas
  });

  test('la lista va por vencimiento, con las R4 inminentes siempre arriba', async () => {
    const tarde = base({ id: 21, persona_id: 'P-0021', persona_nombre_pila: 'Rosa', vence_en: '2026-11-24T08:00:00-06:00' });
    const pronto = base({ id: 22, persona_id: 'P-0044', persona_nombre_pila: 'Chelo', vence_en: '2026-11-23T22:00:00-06:00' });
    alertas = [tarde, r4, pronto];
    await abrir();
    const personas = await screen.findAllByText(/^(Frank|Rosa|Chelo) · P-00/);
    expect(personas.map(n => n.props.children)).toEqual([
      formatear(c.persona, { nombre: 'Frank', id: 'P-0031' }),
      formatear(c.persona, { nombre: 'Chelo', id: 'P-0044' }),
      formatear(c.persona, { nombre: 'Rosa', id: 'P-0021' }),
    ]);
  });
});

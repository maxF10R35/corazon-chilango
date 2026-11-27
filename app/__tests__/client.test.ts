import { ErrorApi, api, fijarUsuario } from '../src/api/client';
import { copy } from '../src/copy/es-MX';

type Llamada = [string, RequestInit];

function respuesta(estado: number, cuerpo?: unknown): Response {
  return {
    ok: estado >= 200 && estado < 300,
    status: estado,
    json: async () => {
      if (cuerpo === undefined) throw new SyntaxError('sin cuerpo');
      return cuerpo;
    },
  } as Response;
}

const fetchFalso = jest.fn();
beforeEach(() => {
  fetchFalso.mockReset();
  global.fetch = fetchFalso as unknown as typeof fetch;
  fijarUsuario(null);
});

const ultima = (): Llamada => fetchFalso.mock.calls.at(-1) as Llamada;

test('agrega X-Demo-User con el usuario elegido', async () => {
  fetchFalso.mockResolvedValue(respuesta(200, { id: 'P-0012' }));
  fijarUsuario('P-0012');
  await api.persona('P-0012');
  const [url, opciones] = ultima();
  expect(url).toMatch(/\/personas\/P-0012$/);
  expect(opciones.method).toBe('GET');
  expect((opciones.headers as Record<string, string>)['X-Demo-User']).toBe('P-0012');
});

test('el Panel de demo firma como DEMO aunque haya otra persona elegida', async () => {
  fetchFalso.mockResolvedValue(respuesta(200, { ahora: '2026-11-23T10:00:00-06:00', eventos_aplicados: 0 }));
  fijarUsuario('P-0012');
  await api.demo.adelantar(1);
  const [url, opciones] = ultima();
  expect(url).toMatch(/\/demo\/reloj$/);
  expect((opciones.headers as Record<string, string>)['X-Demo-User']).toBe('DEMO');
  await api.persona('P-0012');
  expect((ultima()[1].headers as Record<string, string>)['X-Demo-User']).toBe('P-0012');
});

test('sin usuario elegido no manda el encabezado', async () => {
  fetchFalso.mockResolvedValue(respuesta(200, []));
  await api.usuarios();
  expect((ultima()[1].headers as Record<string, string>)['X-Demo-User']).toBeUndefined();
});

test('los cambios mandan JSON', async () => {
  fetchFalso.mockResolvedValue(respuesta(200, { tipo: 'compartir_familiar', vigente: true }));
  fijarUsuario('P-0021');
  await api.cambiarConsentimiento('P-0021', 'compartir_familiar', true);
  const [url, opciones] = ultima();
  expect(url).toMatch(/\/personas\/P-0021\/consentimientos\/compartir_familiar$/);
  expect(opciones.method).toBe('PUT');
  expect((opciones.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  expect(JSON.parse(opciones.body as string)).toEqual({ vigente: true, confirmo_consecuencia: false });
});

test.each([
  [401, 'sinUsuario'],
  [403, 'sinPermiso'],
  [404, 'noExiste'],
  [409, 'conflicto'],
  [422, 'datos'],
  [500, 'desconocido'],
] as const)('un %i se vuelve un error en español (%s) sin el detail del servidor', async (estado, tipo) => {
  fetchFalso.mockResolvedValue(respuesta(estado, { detail: 'Solo la persona puede cambiar sus permisos.' }));
  const error = await api.consentimientos('P-0012').catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ErrorApi);
  expect(error).toMatchObject({ tipo, estado, message: copy.errores[tipo] });
});

test('un 409 que pide una segunda confirmación la expone en `requiere`', async () => {
  fetchFalso.mockResolvedValue(respuesta(409, { detail: { requiere: 'confirmo_consecuencia', mensaje: '…' } }));
  const error = await api.cambiarConsentimiento('P-0031', 'aviso_en_crisis', false).catch((e: unknown) => e);
  expect(error).toMatchObject({ tipo: 'conflicto', requiere: 'confirmo_consecuencia' });
});

test('sin conexión es un error de red', async () => {
  fetchFalso.mockRejectedValue(new TypeError('Failed to fetch'));
  await expect(api.salud()).rejects.toMatchObject({ tipo: 'red', message: copy.errores.red });
});

test('un 204 no tiene cuerpo', async () => {
  fetchFalso.mockResolvedValue(respuesta(204));
  await expect(api.salud()).resolves.toBeUndefined();
});

test('un 422 de la API dice qué campos no pasaron (#38), sin repetir lo que se envió', async () => {
  fetchFalso.mockResolvedValue(
    respuesta(422, {
      detail: [
        { loc: ['body', 'telefono'], msg: 'Value error, Usa un teléfono ficticio…', type: 'value_error' },
        { loc: ['body', 'correo'], msg: 'Value error, Usa un correo ficticio…', type: 'value_error' },
      ],
    }),
  );
  fijarUsuario('P-0044');
  const error = await api.darDeAltaContacto('P-0044', { nombre_pila: 'Paty', parentesco: 'hija', telefono: '5512345678', correo: 'p@gmail.com' }).catch(e => e);
  expect(error).toBeInstanceOf(ErrorApi);
  expect(error.estado).toBe(422);
  expect(error.campos).toEqual(['telefono', 'correo']);
});

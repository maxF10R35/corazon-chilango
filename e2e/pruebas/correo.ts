/**
 * Ayudas de P23 para las pruebas y capturas del modo real: preparar a Carmen con Lucía por la API y leer los correos
 * que llegan al buzón de pruebas (Mailpit). Nada sale a internet.
 */
import { expect, type APIRequestContext } from '@playwright/test';

export const MAILPIT = process.env.MAILPIT ?? 'http://mailpit:8025';
export const PIN = '27053194';

/** Teléfonos y correos ficticios que no choquen entre pruebas (la base del modo real no se reinicia). */
export function datosNuevos() {
  const n = 1000 + Math.floor(Math.random() * 8000);
  return { tel: `551100${n}`, telCuidador: `551200${n}`, correo: `lucia${n}@ejemplo.com`, correoFer: `Fer.Prueba${n}@Ejemplo.com` };
}

/** Lucía registra a Carmen por la API; Carmen entra, acepta el aviso, da sus permisos y autoriza a Lucía con Cochi. */
export async function carmenConLucia(request: APIRequestContext, d: ReturnType<typeof datosNuevos>) {
  const { version } = await (await request.get('/api/cuentas/aviso')).json();
  const registro = await request.post('/api/cuentas/registro/cuidador', {
    data: {
      nombre: 'Lucía', telefono: d.telCuidador, correo: d.correo, contrasena: 'lucia-clave-ficticia', parentesco: 'hija',
      persona: { nombre: 'Carmen', telefono: d.tel, pin: PIN }, aviso_version: version,
    },
  });
  expect(registro.status()).toBe(201);
  const { persona_id: personaId } = await registro.json();
  const { token } = await (await request.post('/api/cuentas/entrar', { data: { identificador: d.tel, credencial: PIN } })).json();
  const headers = { Authorization: `Bearer ${token}` };
  await request.post('/api/cuentas/aviso', { data: { version }, headers });
  for (const tipo of ['compartir_familiar', 'escalamiento_coordinacion', 'aviso_en_crisis']) {
    expect((await request.put(`/api/personas/${personaId}/consentimientos/${tipo}`, { data: { vigente: true }, headers })).ok()).toBe(true);
  }
  const { sesion_id: sesion } = await (await request.post('/api/sesiones/iniciar', { headers })).json();
  await request.post(`/api/sesiones/${sesion}/turno`, { data: { texto: 'Sí' }, headers }); // autoriza a Lucía
  await request.post(`/api/sesiones/${sesion}/terminar`, { headers });
}

/** El último correo que llegó al buzón de pruebas para esa dirección (los manda la API en segundo plano). */
export async function correoPara(request: APIRequestContext, direccion: string): Promise<{ asunto: string; texto: string }> {
  let id: string | undefined;
  await expect
    .poll(async () => {
      const busqueda = await (await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${direccion}"`)}`)).json();
      id = busqueda.messages?.[0]?.ID;
      return id;
    }, { timeout: 15_000 })
    .toBeTruthy();
  const mensaje = await (await request.get(`${MAILPIT}/api/v1/message/${id}`)).json();
  return { asunto: mensaje.Subject, texto: mensaje.Text };
}

export const codigoDe = (texto: string) => texto.split('\n').map(l => l.trim()).find(l => /^\d{4} \d{4}$/.test(l))!;

/**
 * API en modo real (P21) para las pruebas de pantallas: responde `/health` con `modo: real` y las rutas de cuentas
 * (`/cuentas/*`, el PIN), y deja lo demás a la API falsa de siempre (`crearApiFalsa` o `crearApiFamiliarFalsa`), que
 * debe crearse antes. Exige la sesión (`Authorization: Bearer`) en todo lo que no es de entrada y registra si alguna
 * petición mandó `X-Demo-User` (en modo real no debe).
 */
import type { UsuarioDemo } from '../src/api/client';

export const AVISO = '2026-11-28-borrador';
export const CARMEN_REAL: UsuarioDemo = { id: 'P-1001', rol: 'persona_mayor', etiqueta: 'Carmen' };
export const LUCIA_REAL: UsuarioDemo = { id: 'F-LUCIA', rol: 'familiar', etiqueta: 'Lucía' };

type Cuenta = { usuario: UsuarioDemo; identificador: string; credencial: string; avisoAceptado: boolean };
type Opciones = {
  cuentas?: Cuenta[];
  /** El código de invitación que acepta POST /cuentas/invitacion (y el familiar con el que entra). */
  invitacion?: { codigo: string; usuario: UsuarioDemo };
  /** Lo que responde el alta de un contacto en modo real (el código para compartir). */
  codigoAlta?: string;
  /** P23: si el código de invitación también salió por correo. */
  porCorreo?: boolean;
  /** P23, «Olvidé mi PIN»: el código que llegó al correo para ese teléfono (si la cuenta existe). */
  recuperacion?: { telefono: string; codigo: string };
};

export function crearApiReal(opciones: Opciones = {}) {
  const interna = global.fetch;
  const cuentas: Cuenta[] = opciones.cuentas ?? [];
  const sesiones = new Map<string, Cuenta>();
  const llamadas: { metodo: string; ruta: string; cuerpo?: unknown; sesion: boolean }[] = [];
  const conDemoUser: string[] = [];
  const fallos = new Map<string, number>();
  /** P23: el teléfono para avisos registrado en cada sesión. */
  const aparatos = new Map<string, string>();
  let tokens = 0;

  const responder = (status: number, cuerpo?: unknown) =>
    ({ ok: status < 300, status, json: async () => cuerpo }) as Response;
  const abrir = (cuenta: Cuenta) => {
    tokens += 1;
    const token = `token-${tokens}`;
    sesiones.set(token, cuenta);
    return token;
  };

  const fetchReal = jest.fn(async (url: string, opcionesFetch?: RequestInit) => {
    const ruta = url.replace(/^https?:\/\/[^/]+/, '');
    const metodo = opcionesFetch?.method ?? 'GET';
    const encabezados = (opcionesFetch?.headers as Record<string, string> | undefined) ?? {};
    const cuerpo = opcionesFetch?.body ? JSON.parse(opcionesFetch.body as string) : undefined;
    const token = encabezados.Authorization?.replace(/^Bearer /, '');
    const cuenta = token ? sesiones.get(token) : undefined;
    llamadas.push({ metodo, ruta, cuerpo, sesion: cuenta !== undefined });
    if (encabezados['X-Demo-User']) conDemoUser.push(ruta);

    if (ruta === '/health') return responder(200, { status: 'ok', app: 'x', modo: 'real' });
    if (ruta.startsWith('/demo') || ruta === '/auth/demo') return responder(404, { detail: 'Not Found' });
    if (ruta === '/cuentas/aviso' && metodo === 'GET') return responder(200, { version: AVISO });
    if (ruta === '/cuentas/registro/persona' && metodo === 'POST') {
      if (cuerpo.pin === '12345678') return responder(422, { detail: { motivo: 'pin_facil' } });
      const nueva = { usuario: { ...CARMEN_REAL, etiqueta: cuerpo.nombre }, identificador: cuerpo.telefono, credencial: cuerpo.pin, avisoAceptado: true };
      cuentas.push(nueva);
      return responder(201, { token: abrir(nueva), usuario: nueva.usuario });
    }
    if (ruta === '/cuentas/registro/cuidador' && metodo === 'POST') {
      const nueva = { usuario: { ...LUCIA_REAL, etiqueta: cuerpo.nombre }, identificador: cuerpo.correo, credencial: cuerpo.contrasena, avisoAceptado: true };
      cuentas.push(nueva);
      return responder(201, { token: abrir(nueva), usuario: nueva.usuario, persona_id: CARMEN_REAL.id });
    }
    if (ruta === '/cuentas/entrar' && metodo === 'POST') {
      const fallidos = fallos.get(cuerpo.identificador) ?? 0;
      if (fallidos >= 3) return responder(429, { detail: { motivo: 'espera', espera_s: 300 } });
      const encontrada = cuentas.find(c => c.identificador === cuerpo.identificador && c.credencial === cuerpo.credencial);
      if (!encontrada) {
        fallos.set(cuerpo.identificador, fallidos + 1);
        return responder(401, { detail: { motivo: 'credencial', espera_s: fallidos + 1 === 3 ? 300 : 0 } });
      }
      return responder(200, { token: abrir(encontrada), usuario: encontrada.usuario, aviso_aceptado: encontrada.avisoAceptado });
    }
    if (ruta === '/cuentas/invitacion' && metodo === 'POST') {
      if (!opciones.invitacion || cuerpo.codigo !== opciones.invitacion.codigo) return responder(410, { detail: { motivo: 'codigo' } });
      const nueva = { usuario: opciones.invitacion.usuario, identificador: 'fer@ejemplo.com', credencial: cuerpo.contrasena, avisoAceptado: true };
      return responder(200, { token: abrir(nueva), usuario: nueva.usuario });
    }
    if (ruta === '/cuentas/recuperar' && metodo === 'POST') return responder(202, { pedido: true }); // igual con o sin cuenta
    if (ruta === '/cuentas/recuperar/pin' && metodo === 'POST') {
      const r = opciones.recuperacion;
      if (cuerpo.pin === '11111111') return responder(422, { detail: { motivo: 'pin_facil' } });
      if (!r || r.telefono !== cuerpo.telefono || r.codigo.replace(/\D/g, '') !== String(cuerpo.codigo).replace(/\D/g, '')) {
        return responder(410, { detail: { motivo: 'codigo' } });
      }
      const encontrada = cuentas.find(c => c.identificador === cuerpo.telefono);
      if (!encontrada) return responder(410, { detail: { motivo: 'codigo' } });
      encontrada.credencial = cuerpo.pin;
      return responder(200, { token: abrir(encontrada), usuario: encontrada.usuario, aviso_aceptado: encontrada.avisoAceptado });
    }
    // Desde aquí, todo pide sesión (docs/03 casos 19 y 20).
    if (!cuenta) return responder(401, { detail: { motivo: 'sin_sesion' } });
    if (ruta === '/cuentas/yo') return responder(200, { usuario: cuenta.usuario, aviso_aceptado: cuenta.avisoAceptado, aviso_version: AVISO });
    if (ruta === '/cuentas/aviso' && metodo === 'POST') {
      cuenta.avisoAceptado = true;
      return responder(200, { aviso_aceptado: true });
    }
    if (ruta === '/cuentas/salir') {
      sesiones.delete(token!);
      aparatos.delete(token!); // la API borra el teléfono para avisos de esa sesión (P23)
      return responder(204);
    }
    if (ruta === '/cuentas/aparato' && metodo === 'PUT') {
      if (cuenta.usuario.rol === 'persona_mayor') return responder(403, { detail: { motivo: 'persona_mayor' } });
      aparatos.set(token!, cuerpo.token);
      return responder(204);
    }
    if (ruta === '/cuentas/aparato' && metodo === 'DELETE') {
      aparatos.delete(token!);
      return responder(204);
    }
    if (!cuenta.avisoAceptado) return responder(403, { detail: { motivo: 'aviso_pendiente' } });
    if (ruta === '/cuentas/telefono' && metodo === 'PUT') {
      // P24 (#74): el propio familiar; 5500000102 ya es de otro contacto (Jorge, en la semilla).
      if (cuenta.usuario.rol !== 'familiar') return responder(403, { detail: { motivo: 'solo_familiares' } });
      if (cuerpo.telefono === '5500000102') return responder(409, { detail: { motivo: 'telefono_en_uso' } });
      return responder(200, { cambiado: true });
    }
    const pin = ruta.match(/^\/personas\/([^/]+)\/pin$/);
    if (pin && metodo === 'PUT') return responder(200, { persona_id: pin[1], pin_cambiado_en: '2026-11-28T10:00:00-06:00' });
    const respuesta = await interna(url, opcionesFetch);
    if (opciones.codigoAlta && metodo === 'POST' && /^\/personas\/[^/]+\/contactos$/.test(ruta) && respuesta.ok) {
      const datos = await respuesta.json();
      return responder(201, { ...datos, codigo: opciones.codigoAlta, vence_en_horas: 72, por_correo: opciones.porCorreo ?? false });
    }
    return respuesta;
  });
  global.fetch = fetchReal as unknown as typeof fetch;

  return {
    llamadas,
    conDemoUser,
    sesionesAbiertas: () => sesiones.size,
    /** P23: los teléfonos para avisos registrados (uno por sesión). */
    aparatos: () => [...aparatos.values()],
    /** Para preparar una sesión ya guardada en el teléfono. */
    abrirSesion: (usuario: UsuarioDemo, avisoAceptado = true) => abrir({ usuario, identificador: usuario.id, credencial: '', avisoAceptado }),
  };
}

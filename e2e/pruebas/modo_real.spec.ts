/**
 * P21 · Modo real en pantalla, contra la API aislada con MODO=real (base vacía, hora real, sin demo):
 *   MODO_E2E=real ./e2e/correr.sh pruebas/modo_real.spec.ts
 * Registro de la persona mayor y del cuidador, código de invitación, entrar con PIN, aviso de privacidad, cerrar sesión
 * y la accesibilidad de cada pantalla nueva. En modo real no se reinician los datos: cada prueba usa teléfonos y
 * correos ficticios propios. En la web la sesión vive solo en memoria (no hay almacenamiento cifrado).
 */
import { expect, test, type Page } from '@playwright/test';

import { ASSISTANT_NAME, copy, formatear, medir, textoVisible, tocar, visible, type Hallazgo } from './ayudas';

test.skip(process.env.MODO_E2E !== 'real', 'solo contra la API en modo real (MODO_E2E=real)');

const t = copy.cuentas;
const PERSONA = 18; // la entrada usa la letra de la persona mayor
const GENERAL = 16;

/** Cuatro dígitos para teléfonos y correos ficticios que no choquen entre pruebas: 550000XXXX, nombreXXXX@ejemplo.com. */
function datosNuevos() {
  const n = 1000 + Math.floor(Math.random() * 8000);
  return { tel: `550000${n}`, telCuidador: `550000${n + 1}`, correo: `lucia${n}@ejemplo.com`, correoFer: `fer${n}@ejemplo.com` };
}

async function abrir(page: Page) {
  await page.goto('/');
  await expect(textoVisible(page, t.bienvenida.titulo)).toBeVisible();
}

async function escribir(page: Page, etiqueta: string, texto: string) {
  await visible(page, `[aria-label="${etiqueta}"]`).fill(texto);
}

const ir = (page: Page, etiqueta: string) => tocar(page, `[aria-label="${etiqueta}"]`);

async function cerrarSesion(page: Page) {
  await ir(page, t.cerrar.boton);
  await ir(page, t.cerrar.confirmar);
  await expect(textoVisible(page, t.bienvenida.titulo)).toBeVisible();
}

const CONFIGURACION = formatear(copy.configuracion.bienvenida, { asistente: ASSISTANT_NAME });

test('sin demo: no hay usuarios de prueba, Panel ni X-Demo-User', async ({ page, request }) => {
  expect((await (await request.get('/api/health')).json()).modo).toBe('real');
  expect((await request.get('/api/demo/usuarios')).status()).toBe(404);
  expect((await request.get('/api/auth/demo')).status()).toBe(404);
  expect((await request.get('/api/alertas', { headers: { 'X-Demo-User': 'F-LUCIA' } })).status()).toBe(401);
  await abrir(page);
  await expect(page.getByLabel(copy.entrada.panelDemo)).toHaveCount(0);
  await expect(page.getByText(copy.entrada.tituloPerfil)).toHaveCount(0);
});

test('la persona mayor se registra sola y empieza la configuración con Cochi', async ({ page }) => {
  const d = datosNuevos();
  const hallazgos: Hallazgo[] = [];
  await abrir(page);
  hallazgos.push(...(await medir(page, 'Bienvenida', PERSONA)));
  await ir(page, t.bienvenida.persona);
  await escribir(page, t.campos.nombre, 'Carmen');
  await escribir(page, t.campos.telefono, d.tel);
  await escribir(page, t.pin.crear, '27053194');
  await escribir(page, t.pin.repetir, '27053190');
  await ir(page, t.registroPersona.continuar);
  await expect(textoVisible(page, t.pin.noCoinciden)).toBeVisible();
  hallazgos.push(...(await medir(page, 'Crear mi cuenta (con un error)', PERSONA)));
  await escribir(page, t.pin.repetir, '27053194');
  await ir(page, t.registroPersona.continuar);
  await expect(textoVisible(page, t.aviso.borrador)).toBeVisible();
  hallazgos.push(...(await medir(page, 'Aviso de privacidad', PERSONA)));
  await ir(page, t.registroPersona.crear);
  await expect(textoVisible(page, CONFIGURACION)).toBeVisible();
  test.info().attach('hallazgos', { body: JSON.stringify(hallazgos, null, 2), contentType: 'application/json' });
  expect(hallazgos).toEqual([]);
});

test('el cuidador registra a la persona, agrega a Fer con un código y ella acepta el aviso al entrar', async ({ page }) => {
  const d = datosNuevos();
  const hallazgos: Hallazgo[] = [];
  await abrir(page);
  await ir(page, t.bienvenida.cuidador);
  await escribir(page, t.campos.nombre, 'Lucía');
  await escribir(page, t.campos.telefono, d.telCuidador);
  await escribir(page, t.campos.correo, d.correo);
  await escribir(page, t.campos.contrasena, 'lucia-clave-ficticia');
  await escribir(page, t.campos.contrasenaRepetir, 'lucia-clave-ficticia');
  await escribir(page, t.campos.parentesco, 'hija');
  hallazgos.push(...(await medir(page, 'Cuidador · sus datos', PERSONA)));
  await ir(page, t.registroCuidador.continuar);
  await escribir(page, t.campos.nombrePersona, 'Carmen');
  await escribir(page, t.campos.telefonoPersona, d.tel);
  await escribir(page, formatear(t.pin.crearPara, { nombre: 'Carmen' }), '27053194');
  await escribir(page, t.pin.repetir, '27053194');
  hallazgos.push(...(await medir(page, 'Cuidador · la persona', PERSONA)));
  await ir(page, t.registroCuidador.continuar);
  await ir(page, t.registroCuidador.crear);

  // Lucía no ve nada de Carmen: solo «Esperando…» y a quién agregó.
  await expect(textoVisible(page, formatear(t.esperando.titulo, { nombre: 'Carmen' }))).toBeVisible();
  hallazgos.push(...(await medir(page, 'Esperando que Carmen confirme', GENERAL)));
  await ir(page, t.esperando.agregar);
  await escribir(page, copy.configuracion.familiarNombre, 'Fer');
  await escribir(page, copy.configuracion.familiarParentesco, 'nieta');
  await escribir(page, copy.configuracion.familiarTelefono, '5500000403');
  await escribir(page, copy.configuracion.familiarCorreo, d.correoFer);
  await ir(page, copy.configuracion.familiarGuardar);
  const codigo = page.getByText(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/).locator('visible=true').first();
  await expect(codigo).toBeVisible();
  const elCodigo = (await codigo.textContent())!;
  hallazgos.push(...(await medir(page, 'Código de invitación', GENERAL)));
  await ir(page, copy.comun.volver);
  await cerrarSesion(page);

  // Fer entra con su código (escrito en minúsculas y sin guion).
  await ir(page, t.bienvenida.codigo);
  await escribir(page, t.campos.codigo, elCodigo.toLowerCase().replace('-', ''));
  await expect(visible(page, `[aria-label="${t.campos.codigo}"]`)).toHaveValue(elCodigo);
  await escribir(page, t.campos.contrasena, 'fer-clave-ficticia');
  await escribir(page, t.campos.contrasenaRepetir, 'fer-clave-ficticia');
  hallazgos.push(...(await medir(page, 'Código de invitación · entrar', PERSONA)));
  await ir(page, t.invitacion.entrar);
  await expect(textoVisible(page, formatear(copy.familiar.sinAcceso, { nombre: 'Carmen' }))).toBeVisible();
  await cerrarSesion(page);

  // Carmen entra con su teléfono y el PIN que le puso Lucía: primero el aviso, luego la configuración con Cochi.
  await ir(page, t.bienvenida.yaTengo);
  await escribir(page, t.entrar.telefono, d.tel);
  await escribir(page, t.entrar.pin, '27053194');
  hallazgos.push(...(await medir(page, 'Entrar', PERSONA)));
  await ir(page, t.entrar.entrar);
  await expect(textoVisible(page, t.aviso.borrador)).toBeVisible();
  await ir(page, t.aviso.acepto);
  await expect(textoVisible(page, CONFIGURACION)).toBeVisible();
  test.info().attach('hallazgos', { body: JSON.stringify(hallazgos, null, 2), contentType: 'application/json' });
  expect(hallazgos).toEqual([]);
});

test('tres PIN equivocados obligan a esperar, tenga o no cuenta el teléfono', async ({ page }) => {
  const d = datosNuevos();
  await abrir(page);
  await ir(page, t.bienvenida.yaTengo);
  await escribir(page, t.entrar.telefono, d.tel);
  const pin = visible(page, `[aria-label="${t.entrar.pin}"]`);
  for (let i = 0; i < 3; i++) {
    await escribir(page, t.entrar.pin, '40718263');
    await ir(page, t.entrar.entrar);
    await expect(pin).toHaveValue(''); // al terminar cada intento se limpia el PIN
  }
  await expect(textoVisible(page, `${t.errores.credencial} ${formatear(t.errores.espera, { minutos: 5 })}`)).toBeVisible();
  await escribir(page, t.entrar.pin, '40718263');
  await ir(page, t.entrar.entrar);
  await expect(textoVisible(page, formatear(t.errores.espera, { minutos: 5 }))).toBeVisible();
});

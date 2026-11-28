/**
 * Capturas de P21 (modo real) para revisar la bienvenida, los dos registros, el aviso de privacidad, «Esperando…», el
 * código de invitación, entrar con error y cerrar sesión. Solo con P21=1, contra la API aislada en modo real.
 */
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { copy, formatear, textoVisible, tocar, visible } from '../pruebas/ayudas';

const SALIDA = process.env.CAPTURAS ?? '/capturas';
test.skip(!process.env.P21, 'solo para revisar P21 (P21=1, contra la API en modo real)');

const t = copy.cuentas;

async function captura(page: Page, nombre: string, mostrar?: string) {
  if (mostrar) await textoVisible(page, mostrar).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(SALIDA, `${nombre}.png`) });
}

const escribir = (page: Page, etiqueta: string, texto: string) => visible(page, `[aria-label="${etiqueta}"]`).fill(texto);
const ir = (page: Page, etiqueta: string) => tocar(page, `[aria-label="${etiqueta}"]`);

test('Modo real (P21)', async ({ page }) => {
  const n = 1000 + Math.floor(Math.random() * 8000);
  await page.goto('/');
  await expect(textoVisible(page, t.bienvenida.titulo)).toBeVisible();
  await captura(page, 'p21-1-bienvenida');

  await ir(page, t.bienvenida.persona);
  await escribir(page, t.campos.nombre, 'Carmen');
  await escribir(page, t.campos.telefono, '550000');
  await escribir(page, t.pin.crear, '27053194');
  await escribir(page, t.pin.repetir, '27053190');
  await ir(page, t.registroPersona.continuar);
  await captura(page, 'p21-2-registro-persona-errores', t.pin.noCoinciden);
  await ir(page, copy.ajustes.volver);

  await ir(page, t.bienvenida.cuidador);
  await escribir(page, t.campos.nombre, 'Lucía');
  await escribir(page, t.campos.telefono, `550000${n + 1}`);
  await escribir(page, t.campos.correo, `lucia${n}@ejemplo.com`);
  await escribir(page, t.campos.contrasena, 'lucia-clave-ficticia');
  await escribir(page, t.campos.contrasenaRepetir, 'lucia-clave-ficticia');
  await escribir(page, t.campos.parentesco, 'hija');
  await captura(page, 'p21-3-cuidador-paso-1');
  await ir(page, t.registroCuidador.continuar);
  await escribir(page, t.campos.nombrePersona, 'Carmen');
  await escribir(page, t.campos.telefonoPersona, `550000${n}`);
  await escribir(page, formatear(t.pin.crearPara, { nombre: 'Carmen' }), '27053194');
  await escribir(page, t.pin.repetir, '27053194');
  await captura(page, 'p21-4-cuidador-paso-2', t.pin.repetir);
  await ir(page, t.registroCuidador.continuar);
  await expect(textoVisible(page, t.aviso.borrador)).toBeVisible();
  await captura(page, 'p21-5-aviso');
  await captura(page, 'p21-6-aviso-final', t.registroCuidador.crear);
  await ir(page, t.registroCuidador.crear);

  await expect(textoVisible(page, formatear(t.esperando.titulo, { nombre: 'Carmen' }))).toBeVisible();
  await captura(page, 'p21-7-esperando');
  await ir(page, t.esperando.agregar);
  await escribir(page, copy.configuracion.familiarNombre, 'Fer');
  await escribir(page, copy.configuracion.familiarParentesco, 'nieta');
  await escribir(page, copy.configuracion.familiarTelefono, '5500000403');
  await escribir(page, copy.configuracion.familiarCorreo, `fer${n}@ejemplo.com`);
  await ir(page, copy.configuracion.familiarGuardar);
  await captura(page, 'p21-8-codigo', t.codigoInvitacion.compartir);
  await ir(page, copy.comun.volver);
  await ir(page, t.cerrar.boton);
  await captura(page, 'p21-9-cerrar-sesion');
  await ir(page, t.cerrar.confirmar);

  await ir(page, t.bienvenida.yaTengo);
  await escribir(page, t.entrar.telefono, `550000${n}`);
  await escribir(page, t.entrar.pin, '40718263');
  await ir(page, t.entrar.entrar);
  await expect(textoVisible(page, t.errores.credencial)).toBeVisible();
  await captura(page, 'p21-10-entrar-error');
  await ir(page, copy.ajustes.volver);
  await ir(page, t.bienvenida.codigo);
  await escribir(page, t.campos.codigo, 'k7m4q2xp');
  await captura(page, 'p21-11-invitacion');
});

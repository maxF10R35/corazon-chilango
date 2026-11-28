// Sirve la web exportada (e2e/.web) y reenvía /api/* a la API aislada de las pruebas: un solo origen, sin CORS.
// No escribe registros: por /api/sesiones/*/turno pasa el texto de las pláticas de prueba (CLAUDE.md, regla 1).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('./.web/', import.meta.url));
const API = (process.env.API_E2E ?? 'http://localhost:8000').replace(/\/+$/, '');
const PUERTO = Number(process.env.PUERTO_E2E ?? 4173);
// P21: `authorization` lleva la sesión del modo real (el token no se registra en ningún lado).
const PASAN = ['content-type', 'x-demo-user', 'accept', 'x-admin-token', 'authorization'];
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
};

async function leerCuerpo(peticion) {
  const partes = [];
  for await (const parte of peticion) partes.push(parte);
  return Buffer.concat(partes);
}

async function reenviar(peticion, respuesta) {
  const encabezados = Object.fromEntries(PASAN.filter(n => peticion.headers[n]).map(n => [n, peticion.headers[n]]));
  const cuerpo = await leerCuerpo(peticion);
  try {
    const r = await fetch(API + peticion.url.slice('/api'.length), {
      method: peticion.method,
      headers: encabezados,
      body: cuerpo.length ? cuerpo : undefined,
    });
    respuesta.writeHead(r.status, {
      'content-type': r.headers.get('content-type') ?? 'application/json',
      'cache-control': 'no-store',
    });
    respuesta.end(Buffer.from(await r.arrayBuffer()));
  } catch {
    respuesta.writeHead(502, { 'content-type': 'application/json' });
    respuesta.end('{"detail":"La API de pruebas no responde."}');
  }
}

async function estatico(peticion, respuesta) {
  const ruta = decodeURIComponent(new URL(peticion.url, 'http://x').pathname);
  const archivo = normalize(join(RAIZ, ruta));
  const dentro = archivo.startsWith(RAIZ);
  for (const candidato of dentro ? [archivo, join(RAIZ, 'index.html')] : []) {
    try {
      const datos = await readFile(candidato);
      respuesta.writeHead(200, { 'content-type': TIPOS[extname(candidato)] ?? 'application/octet-stream' });
      respuesta.end(datos);
      return;
    } catch {
      // no existe: la app es de una sola página, se sirve index.html
    }
  }
  respuesta.writeHead(404);
  respuesta.end();
}

createServer((peticion, respuesta) => {
  void (peticion.url.startsWith('/api/') ? reenviar(peticion, respuesta) : estatico(peticion, respuesta));
}).listen(PUERTO, '0.0.0.0');

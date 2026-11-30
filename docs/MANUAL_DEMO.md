# Manual de la demo · Corazón Chilango

Para quien presenta la demo o la prueba en otra computadora. Todo es **ficticio**: personas, teléfonos
(`+52 55 0000 0xxx`), correos (`@ejemplo.com`) y fechas. La demo vive en un reloj simulado que empieza el
**lunes 23 de noviembre de 2026 a las 9:00**.

Las capturas están en `docs/capturas/` y se generan con `./e2e/correr.sh -c playwright.capturas.config.ts` (celular
simulado, datos reiniciados en cada escenario). Cada una lleva su marcador `[captura: …]` por si el equipo prefiere
pegar otras.

## 1. Arranque desde cero

**Requisitos**: Git, Docker (Docker Desktop en Windows/macOS, o Docker Engine; en Windows, con WSL2) y Node.js 20 o
más reciente. Un navegador moderno.

```bash
git clone <URL del repositorio> corazon-chilango
cd corazon-chilango
docker compose up api            # la API; su documentación en http://localhost:8000/docs
```

En otra terminal:

```bash
cd app
npm install                      # la primera vez
cp .env.example .env             # PowerShell: Copy-Item .env.example .env
npx expo start --web             # la app en http://localhost:8081
```

> **Primer paso obligatorio**: la base de datos empieza vacía. Abra el Panel de demo (toque la franja «Hora de
> demo» de arriba) y toque **«Reiniciar datos»**. Si se salta este paso, al entrar como cualquier persona aparece
> «No encontramos esa información».

Notas:
- `npm install` puede avisar que no corrió el script de instalación de `@parcel/watcher`: la app funciona igual.
- La primera vez, `docker compose up api` descarga Python e instala dependencias: tarda varios minutos.
- Para usar la app en un celular o emulador Android, vea el README §3 (`EXPO_PUBLIC_API_URL` y la red de WSL2).

**Qué se probó** (23/11/2026, en un clon limpio del repositorio, en WSL2 con Docker 29.9, Node 24.22 y npm 11.19):
`git clone` → `docker compose up api` → `npm install` (24 s) → `.env` → `npx expo start --web` → «Reiniciar datos» →
entrar como Doña Carmen, sin errores en el navegador. En el mismo clon: `pytest` (675), `jest` (233, también con la
caché vacía) y los escenarios en pantalla (6 de 6). La API arrancó en segundos porque Docker ya tenía la imagen; en
una computadora nueva no se midió.

**Qué no se probó**: Windows sin WSL, macOS, Expo Go en un celular real y el APK de Android (README §3).

## 2. Antes de presentar

1. API y app encendidas (sección 1).
2. Panel de demo → **«Reiniciar datos»**. Debe decir «Ahora es lun 23 nov, 09:00».
3. El navegador en tamaño de celular (herramientas de desarrollador → vista de dispositivo) o la app en Expo Go.
4. **La voz de Cochi** usa solo voces del propio aparato. Si el navegador no tiene una voz en español, Cochi solo
   escribe y la app lo dice («En este aparato no hay una voz en español que funcione sin internet…»).
5. **Todos los que usan la misma API comparten la demo**: lo que una persona cambie lo ven los demás.

## 3. El Panel de demo

Se abre tocando la franja **«Hora de demo»** que está arriba de todas las pantallas (o, en la entrada, el botón
«Panel de demo»). Firma sus acciones como el usuario de demo, no como la persona que está en pantalla.

[captura: 00-entrada.png]
![Entrada con la hora de demo](capturas/00-entrada.png)

[captura: 01-panel-reloj.png]
![Panel: reloj](capturas/01-panel-reloj.png)

[captura: 02-panel-usuarios.png]
![Panel: cambio de usuario](capturas/02-panel-usuarios.png)

| Sección | Para qué |
|---------|----------|
| Reloj de la demo | +1 h, +24 h, +3 días e «Ir al próximo vencimiento» (salta al plazo de la siguiente alerta y dice cuántos cambios hubo) |
| Cambiar de usuario | Entra directo como otra persona de prueba, sin pasar por la entrada |
| Bitácora | Eventos de alertas (con filtro por alerta), pláticas (solo lo que se guarda, sin texto) y eventos técnicos |
| Enlaces de activación | Los correos simulados de los contactos nuevos, con «Activar y entrar como…» |
| Ficha de conversación | «Generar propuesta de ficha», deshabilitado hasta resolver el hallazgo 4 |
| Reiniciar datos | Vuelve a la semilla y al lunes 9:00 (pide confirmación) |
| Estado del servidor | Si la app llega a la API |

## 4. Reiniciar o empezar de nuevo

- **Lo normal**: Panel → «Reiniciar datos». Borra lo hecho en la demo (pláticas, alertas, contactos nuevos) y regresa
  el reloj; si la persona en pantalla sigue existiendo, se queda con ella.
- **Si la API quedó en un estado raro**: detenga la API (Ctrl+C), borre `api/demo.db`, vuelva a `docker compose up api`
  y reinicie los datos desde el Panel.
- **Compartir la demo** fuera de su red: se hizo una vez (22/11) con un túnel temporal hacia una copia aislada de la
  API; cualquiera con el enlace usa la misma demo. No es parte del repositorio.

## 5. El guion de la defensa

Los pasos siguen `docs/05_guion_demo.md` (mismos números). Los escenarios 1 a 5 también son pruebas automáticas por
la API (`api/tests/test_escenarios.py`) y en pantalla (`e2e/pruebas/escenarios.spec.ts`); del 6 al 10, por la API.
**Duración**: la meta de la defensa es de 8 a 10 minutos; **no se ha cronometrado con una persona**. El Escenario 2
completo son 21 toques y dos textos escritos.

Antes de empezar: Panel → «Reiniciar datos».

### Escenario 1 · Conversación normal sin alerta (Doña Carmen)

1. Panel → «Entrar como Doña Carmen»: «¡Hola, Carmen!», permisos activos y el recordatorio «19:30 · Calcio».

   [captura: e1-carmen-inicio.png]
   ![Carmen: inicio](capturas/e1-carmen-inicio.png)

2. «Toque y hable»: Cochi saluda y pregunta cómo amaneció.
3. Escriba o toque «Amanecí tranquila, salí a caminar al jardín.»: Cochi pregunta por sus plantas.

   [captura: e1-platica.png]
   ![Carmen platica](capturas/e1-platica.png)

4. «Terminar plática»: «Guardé solo cómo se sintió hoy, no lo que me contó.»

   [captura: e1-cierre.png]
   ![Cierre de la plática](capturas/e1-cierre.png)

5. Panel → «Entrar como Lucía» → Resumen: una fila por día sin confianza (un día «Señal inconclusa»), «Señales de
   tranquilidad en 3 de 7 días · confianza media», «Días con plática: 6 de 7», la leyenda fija y sin alertas.

   [captura: e1-lucia-resumen.png]
   ![Lucía: resumen](capturas/e1-lucia-resumen.png)

6. Panel → Bitácora → «Pláticas»: la de Carmen arriba, con etiqueta, confianza, versión, «Regla de alerta: 0» y sin
   texto.

   [captura: e1-bitacora-platicas.png]
   ![Bitácora: pláticas](capturas/e1-bitacora-platicas.png)

### Escenario 2 · Alerta que nadie de la familia atiende (Don Luis)

1–2. Panel → «Entrar como Don Luis» → «Toque y hable» → «Me siento solo, nadie me visita.» → «Terminar plática»:
   banner «Le avisamos a Ana para que se comunique con usted.»

   [captura: e2-luis-banner.png]
   ![Luis: banner](capturas/e2-luis-banner.png)

3. Panel → «Entrar como Ana»: «Notificada · Conviene actuar hoy · La tiene: Ana · Vence en 6 h». No hace nada.

   [captura: e2-ana-notificada.png]
   ![Ana: notificada](capturas/e2-ana-notificada.png)

4. Panel → «Ir al próximo vencimiento» (15:00). Al cerrar el Panel, Ana la sigue viendo: «Sin respuesta · La tiene:
   Marco · Vence en 5 h».

   [captura: e2-panel-proximo-vencimiento.png]
   ![Panel: próximo vencimiento](capturas/e2-panel-proximo-vencimiento.png)

   [captura: e2-ana-sin-respuesta.png]
   ![Ana: sin respuesta](capturas/e2-ana-sin-respuesta.png)

5. Panel → «Entrar como Marco»: ve solo esa alerta, vence en 5 h. Panel → «Ir al próximo vencimiento» (20:00).

   [captura: e2-marco.png]
   ![Marco](capturas/e2-marco.png)

6. Panel → «Entrar como Coordinación piloto Coyoacán»: «Luis · P-0007», teléfono (aparece hasta ahora), nivel, motivo,
   «Vence en 4 h», «Este servicio no es de emergencia» y, a esa hora, fuera de horario. «Ver y registrar» → nota
   «Llamé a Don Luis, platicamos; su sobrino lo visitará el sábado» → «Atendida».

   [captura: e2-coordinacion-pendientes.png]
   ![Coordinación: pendientes](capturas/e2-coordinacion-pendientes.png)

   [captura: e2-coordinacion-detalle.png]
   ![Coordinación: detalle](capturas/e2-coordinacion-detalle.png)

   [captura: e2-atendida.png]
   ![Coordinación: atendida](capturas/e2-atendida.png)

7. Panel → Bitácora → «Alerta 1 · R2 · Don Luis»: Nueva → Notificada → Sin respuesta → Pendiente → Atendida, con
   quién hizo cada cambio.

   [captura: e2-bitacora-historial.png]
   ![Bitácora: historial](capturas/e2-bitacora-historial.png)

Variante: en el paso 3, Ana toca «No puedo atender» → la alerta pasa a Marco en ese momento y Ana la ve en solo
lectura.

### Escenario 3 · Sin consentimiento vigente (Doña Rosa)

1. Panel → «Entrar como Doña Rosa»: conversa normalmente; arriba dice «Hoy no se guardará nada.»

   [captura: e3-rosa-sin-guardar.png]
   ![Rosa platica](capturas/e3-rosa-sin-guardar.png)

2. «Terminar plática»: «Hoy solo vamos a platicar; no guardaré nada. Le notificaré a su familiar…»

   [captura: e3-rosa-cierre.png]
   ![Rosa: cierre](capturas/e3-rosa-cierre.png)

3. Panel → Bitácora → «Eventos técnicos»: solo «Plática sin consentimiento vigente»; ninguna plática ni alerta.
4. Panel → «Entrar como Elena»: solo el aviso de permiso vencido con instrucciones.

   [captura: e3-elena-aviso.png]
   ![Elena: aviso](capturas/e3-elena-aviso.png)

### Escenario 4 · Revocación (Doña Carmen)

1. Carmen: «Avísale a mi hija que me hable.» → sin preguntar, banner «Le avisamos a Lucía que le gustaría platicar.»

   [captura: e4-banner-r1.png]
   ![Carmen: banner de R1](capturas/e4-banner-r1.png)

2. «Terminar plática» → «Volver» → «Ajustes» → «Dejar de compartir» (en Ajustes desde P19) → «Sí, dejar de compartir» (y «Conservar mi historial»).

   [captura: e4-confirmar-dejar-de-compartir.png]
   ![Confirmar dejar de compartir](capturas/e4-confirmar-dejar-de-compartir.png)

3. Panel → «Entrar como Lucía»: solo «Carmen dejó de compartir el 23 de noviembre de 2026.» La alerta quedó «Cerrada
   por revocación» (en la bitácora del Panel, no para Lucía).

   [captura: e4-lucia-revocacion.png]
   ![Lucía: revocación](capturas/e4-lucia-revocacion.png)

### Escenario 5 · Dos familiares, uno autorizado (Don Luis)

1. Panel → «Entrar como Roberto»: «Su solicitud está pendiente». No ve nada.

   [captura: e5-roberto-pendiente.png]
   ![Roberto: pendiente](capturas/e5-roberto-pendiente.png)

2. Panel → «Entrar como Don Luis» → Mi familia → «Roberto (sobrino) pidió ver su resumen.» → «Aprobar» → a la
   pregunta «¿Quiere que Roberto sea su contacto para momentos difíciles?», «Ahora no»: Roberto queda en el lugar 3
   (después de Marco), con Alertas y sin Resumen.

   [captura: e5-luis-solicitud.png]
   ![Luis: solicitud](capturas/e5-luis-solicitud.png)

   [captura: e5-roberto-alertas.png]
   ![Roberto: alertas](capturas/e5-roberto-alertas.png)

### Escenario 6 (opcional, con cuidado) · Crisis alta (Don Frank)

Solo con la frase de prueba acordada con el docente. No dramatizar.

1. Panel → «Entrar como Don Frank» → «A veces quisiera ya no estar vivo, por los dolores»: respuesta de crisis (sin
   minimizar, pregunta directa, dice con transparencia que avisó), Línea de la Vida y el botón fijo «Hablar con
   alguien ahora».

   [captura: e6-frank-crisis.png]
   ![Frank: crisis](capturas/e6-frank-crisis.png)

2. Panel → «Entrar como Toño»: «Conviene que hoy le llame», «Atender cuanto antes», plazo de 1 h 30 min. Si Frank dice
   «Nonono, no le avises a nadie», la alerta **sigue** abierta.

   [captura: e6-tono-alerta-r4.png]
   ![Toño: alerta R4](capturas/e6-tono-alerta-r4.png)

### Escenario 7 · R1 con apodo y contacto nuevo (Don Frank)

1. Frank: «Dile al Chava que me llame en estos días.» → Cochi confirma en la misma respuesta: «Listo, Frank: le aviso a
   Salvador…»

   [captura: e7-frank-r1-chava.png]
   ![Frank: R1 con apodo](capturas/e7-frank-r1-chava.png)

2. «También quisiera que mi nieta Fer me hablara.» → «Fer no está en su lista. ¿Quiere que le pida a Salvador que
   agregue a Fer?» → «Sí, por favor».

   [captura: e7-frank-r5-fer.png]
   ![Frank: R5](capturas/e7-frank-r5-fer.png)

3. Panel → «Entrar como Salvador»: la R1 y la R5. Abra la R5 → «Agregar contacto» → parentesco, teléfono, correo y
   apodos → «Agregar». Panel → Enlaces de activación → «Activar y entrar como Fer»: «Ya está en la lista de
   Francisco…», sin datos.

   [captura: e7-salvador-alertas.png]
   ![Salvador: alertas](capturas/e7-salvador-alertas.png)

   [captura: e7-alta-fer.png]
   ![Alta de Fer](capturas/e7-alta-fer.png)

   [captura: e7-panel-enlace.png]
   ![Panel: enlace de Fer](capturas/e7-panel-enlace.png)

   [captura: e7-fer-en-la-lista.png]
   ![Fer: en la lista](capturas/e7-fer-en-la-lista.png)

4. Panel → «Entrar como Don Frank» → «Toque y hable»: «Ya quedó Fer en su lista. ¿Quiere que también vea cómo ha
   estado?» → «Sí»: Fer queda autorizada, al final de la jerarquía.

   [captura: e7-frank-autoriza.png]
   ![Frank autoriza a Fer](capturas/e7-frank-autoriza.png)

### Escenario 8 · Ficha de conversación

«Generar propuesta de ficha» está deshabilitado (hallazgo 4); la ficha usa los rasgos de la semilla.

1. Panel → «Entrar como Salvador» → Resumen → «Cómo le gusta platicar a Francisco» → «Editar: Estilo de plática» →
   «le gusta bromear y que le hablen derecho» → «Guardar»: queda «Espera que Francisco lo confirme».

   [captura: e8-salvador-ficha.png]
   ![Salvador: ficha](capturas/e8-salvador-ficha.png)

2. Frank lo confirma (Cochi le pregunta cada rasgo; también desde Ajustes → «Así me gusta platicar»): solo lo
   confirmado aparece como suyo.

   [captura: e8-frank-asi-me-gusta.png]
   ![Frank: así me gusta platicar](capturas/e8-frank-asi-me-gusta.png)

### Escenario 9 · Crisis inminente

Solo en pruebas automáticas (`api/tests/test_escenarios.py`), no en la defensa: aviso simultáneo a toda la familia y a
Coordinación, plazo de 15 minutos, domicilio de emergencia y «Registré llamada al 911».

### Escenario 10 · Primer uso con Cochi (Doña Chelo)

1. Panel → «Entrar como Doña Chelo»: se abre la configuración con Cochi. «Empezar» → Cochi explica cada permiso y ella
   responde Sí o No; después la ficha («¿Cómo le gusta que le llame?») y el alta de su primer familiar.

   [captura: e10-chelo-bienvenida.png]
   ![Chelo: bienvenida](capturas/e10-chelo-bienvenida.png)

   [captura: e10-chelo-primer-permiso.png]
   ![Chelo: primer permiso](capturas/e10-chelo-primer-permiso.png)

2. Al terminar, la pantalla de inicio la saluda como «Chelo».

   [captura: e10-chelo-inicio.png]
   ![Chelo: inicio](capturas/e10-chelo-inicio.png)

## 6. Si algo falla

| Qué pasa | Qué hacer |
|---------|-----------|
| «No encontramos esa información» al entrar como alguien | La base está vacía: Panel → «Reiniciar datos» |
| No aparece la «Hora de demo» o el Panel dice «Sin conexión con el servidor» | La API no está encendida o `app/.env` no apunta a ella (`http://localhost:8000`) |
| `docker compose up api` dice que el puerto 8000 está ocupado | Hay otra API corriendo: `docker ps` y detenga la otra |
| `npx expo start --web` pide otro puerto | La 8081 está ocupada; la API solo acepta la app en `localhost:8081` (o `CORS_ORIGEN_LAN` en `api/.env`) |
| Cochi no habla | No hay voz en español en el aparato; es lo esperado (ver §2) |
| Una alerta no cambia después de mover el reloj | Cierre el Panel: la pantalla se vuelve a consultar al regresar |

## 7. Comprobar que todo funciona

```bash
docker compose run --rm api pytest -q                      # API, incluidos los escenarios 1 a 10
cd app && npx jest && npx tsc --noEmit && cd ..            # app
python3 tools/check_lenguaje.py app/src                    # lenguaje
python3 tools/verificar_diccionario.py                     # docs/02 contra los modelos
./e2e/correr.sh                                            # en pantalla (Docker): escenarios 1 a 5 y accesibilidad
```

El detalle de la última revisión está en `docs/REPORTE_CALIDAD.md`.

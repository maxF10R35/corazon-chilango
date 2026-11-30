# Instalar la app en un teléfono Android (red local)

Esta guía es de P17. Sirve para instalar Corazón Chilango en un teléfono Android y usarla contra la computadora del
equipo por Wi-Fi.

**Qué es y qué no es.** Es la misma demo que corre en el navegador, instalada como app: se entra eligiendo un usuario
de prueba, hay Panel de demo y el reloj es simulado. Desde P21 la misma app también funciona en **modo real** (cuentas
propias, PIN, hora real, sin Panel): la app elige sola según el servidor al que se conecte (paso 2b). En los dos modos,
solo datos ficticios.

**Seguridad.**
- La API no pide contraseña y la conexión no va cifrada (HTTP).
- Cualquiera conectado al mismo Wi-Fi podría usarla.
- Úsela solo con los datos ficticios de la demo, en una red de confianza (la de su casa, no la de un café).
- Cierre el puerto al terminar (paso 6).

## Qué se necesita

| Dónde | Qué |
|-------|-----|
| Computadora (Windows) | Docker Desktop con WSL, el proyecto y los modelos de voz en `modelos/` (para la plática por voz; con GPU NVIDIA va mucho más rápido) |
| Computadora, solo para compilar | Android Studio (trae Java y el SDK de Android) y Node.js. React Native 0.88 pide la plataforma 37, build-tools 37.0.0 y el NDK 27.1.12297006 |
| Teléfono | Android 7 o más reciente, conectado **al mismo Wi-Fi** que la computadora |

## 1. Compilar el APK

Desde la raíz del proyecto, en WSL:

```bash
./tools/compilar_apk.sh                  # el servidor por omisión es la IP Wi-Fi de esta computadora
./tools/compilar_apk.sh http://IP:8000   # u otra dirección (igual se cambia después en la app)
```

El APK queda en `entregas/corazon-chilango-<fecha>.apk` (unos 28 MB, fuera de git). La primera vez tarda unos
7 minutos, porque Gradle descarga lo que necesita; las siguientes, unos 4 minutos.

**Qué hace.** Gradle no puede usar el Java ni el SDK de Windows desde dentro de WSL, así que el script corre del lado
de Windows (`tools/compilar_apk.ps1`, solo para esa ejecución, con `-ExecutionPolicy Bypass`):
1. Revisa que haya al menos 15 GB libres en C:.
2. Copia `app/` a `C:\cca`, sin `node_modules`. La carpeta es corta a propósito: las rutas de C++ de React Native
   pasan de 260 caracteres.
3. Instala las dependencias, solo si cambiaron.
4. Genera el proyecto de Android (`expo prebuild`).
5. Compila con Gradle, con la memoria contenida (2 GB) porque Windows comparte la RAM con WSL y Docker. Compila
   solo para arm64, la arquitectura de los teléfonos actuales.

**Requisito que no trae Android Studio de fábrica: CMake 3.31.6.** El CMake 3.22.1 que viene con el SDK usa una
versión de ninja que falla con rutas de más de 260 caracteres, aunque Windows las tenga activadas. Se instala una
vez, desde Android Studio (SDK Manager → SDK Tools → CMake 3.31.6) o en PowerShell:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\cmdline-tools\latest\bin\sdkmanager.bat" --install "cmake/3.31.6"
```

**Java.** Compiló con el Java 25 que trae Android Studio (26/11). Si una versión futura de React Native pide otro,
Gradle lo dice al empezar.

**Permisos del APK.** Internet, micrófono, ajustes de audio, vibración, estado de la red y mantener la pantalla
activa. Desde P19 también mostrar avisos (el aviso de cada medicamento) y rehacer esos avisos al reiniciar el teléfono.
Desde P23 (con `app/google-services.json`), recibir avisos push de Firebase. No pide almacenamiento, contadores sobre el ícono, ventanas flotantes, servicios en segundo plano ni alarmas exactas: Android puede retrasar el
aviso del medicamento unos minutos si el teléfono está ahorrando batería.

**Versión.** El APK de P24 es la versión 0.7.0 (código 7): `entregas/corazon-chilango-20261129-2104.apk`, con Firebase y los mismos permisos que el 0.6.0 (P23). Se instala encima de los anteriores sin desinstalarlos y
conserva la dirección del servidor y los avisos de medicamentos. P21 no agrega permisos: la sesión del modo real (solo
el token) va en el almacenamiento cifrado del teléfono y queda fuera de los respaldos automáticos de Android.

## 2. Levantar el servidor en la computadora

Desde la raíz del proyecto, en WSL:

```bash
docker compose up -d api                                      # la API, en el puerto 8000
docker compose -f compose.yaml -f compose.gpu.yaml up -d voz  # voz a texto y voz de Cochi (con GPU)
```

Si la base está vacía, primero entre en la app como Panel de demo y toque «Reiniciar datos», como en la demo
normal. Sin el servicio de voz la app funciona igual: se escribe o se tocan frases, y Cochi usa la voz del teléfono.

## 2b. Modo real (P21), en lugar de la demo

Usa **otra base** (`real.db`): la demo (`demo.db`) no se toca. Las dos usan el puerto 8000, así que se levanta una u
otra.

```bash
docker compose stop api                                            # detiene la demo (no borra demo.db)
# Una vez: la cuenta de Coordinación (pide la contraseña; no se muestra ni se guarda en claro)
docker compose run --rm -e DATABASE_URL=sqlite:////code/real.db api \
    python -m scripts.crear_coordinacion --correo coordinacion@ejemplo.com
# La API en modo real (Ctrl+C para detenerla)
docker compose run --rm --service-ports -e MODO=real -e DATABASE_URL=sqlite:////code/real.db \
    -e RESPALDOS_DIR=/code/respaldos api
```

**Avisos push y correo (P23).** Con Firebase y Gmail en `api/.env` (`docs/CONFIGURAR_AVISOS_Y_CORREO.md`), esta API
manda los avisos push y los correos de verdad; no hace falta nada más en el comando. Antes de probar en el teléfono:

```bash
# El correo funciona (un correo de prueba solo a usted):
docker compose run --rm api python -m scripts.probar_correo su.correo@gmail.com
```

El APK debe compilarse con `app/google-services.json` en su lugar (el de P23 ya lo trae). Para probar correos sin
Gmail, use el buzón de pruebas (guía de configuración §3). En la demo no se manda ningún correo.

**Cómo probar los avisos push (#68).** El aviso va solo a quien tiene la sesión abierta en un teléfono **cuando la
alerta le llega**, y una sola vez por alerta. Al cerrar sesión se borra ese teléfono. Por eso:

- El familiar (o Coordinación) entra en **un** teléfono y **no cierra sesión** durante la prueba; puede cerrar la app.
- La persona mayor platica en **otro** teléfono o en la web (`npx expo start --web`, con la dirección de esta API).
- Si un mismo teléfono pasa por varias cuentas, solo recibe los avisos de la que está dentro en ese momento.

En la consola de la API, cada aviso deja una línea sin nombres ni tokens:

| Línea | Qué quiere decir |
|-------|------------------|
| `corazon.push · Avisos push: 1 enviados, 0 teléfonos borrados, 0 con error; 0.4 s desde la alerta…` | Firebase lo aceptó. Si no llega al teléfono, es del lado del teléfono (vea «Si algo falla») |
| `corazon.push · Avisos push: 1 por avisar sin teléfono registrado…` | Quien lo recibe no tenía sesión abierta en un teléfono con permiso de avisos; verá la alerta al entrar |
| `corazon.push · Firebase no aceptó un aviso: 404 NOT_FOUND UNREGISTERED` | Ese teléfono ya no recibe (app desinstalada o datos borrados): se borra solo |
| `corazon.push · No se pudo mandar un aviso push: URLError` | La computadora no llegó a Firebase (internet) |

Para volver a la demo: detener la de modo real (Ctrl+C) y `docker compose up -d api`. La app se da cuenta sola al
abrirla (o al tocar «Probar y guardar» en Servidor). Los respaldos diarios quedan en `api/respaldos/` (fuera de git).

## 3. Abrir el puerto 8000 en el firewall de Windows

**Primero revise si ya está abierto.** Docker Desktop suele crear su propia regla de entrada, «Docker Desktop Backend»,
que deja pasar todos los puertos publicados por Docker: en la computadora del equipo ya existía (26/11), y el
teléfono llegó a la API sin agregar nada. Para revisarlo, abra en el navegador del teléfono
`http://<IP de la computadora>:8000/health` (paso 4). Si responde `"status":"ok"`, salte al paso 5.

> **Cuidado:** esa regla de Docker vale también en redes **públicas**. Mientras la API esté prendida, cualquiera
> conectado a la misma red puede usarla. En una red que no sea la de su casa, apague la API
> (`docker compose stop api`).

Si no responde, abra el puerto en **PowerShell como administrador**. Lo corre una persona del equipo; Claude no tiene
esos permisos:

```powershell
New-NetFirewallRule -DisplayName "Corazon Chilango API (demo)" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow -Profile Private
```

La regla solo vale en redes marcadas como **privadas**. Si su Wi-Fi aparece como pública, cámbiela a privada en
Configuración → Red e Internet → Wi-Fi → (su red) → Tipo de perfil de red.

## 4. Saber la dirección de la computadora

En PowerShell:

```powershell
ipconfig
```

Busque el adaptador **Wi-Fi** y anote la «Dirección IPv4», por ejemplo `192.168.1.50`. Para comprobar que se ve desde
el teléfono, abra en su navegador `http://192.168.1.50:8000/health` (con su número). Debe decir `"status":"ok"`.

## 5. Instalar y conectar

1. **Pasar el APK al teléfono.** Cópielo por cable o por correo. También puede descargarlo por la red, sirviendo solo
   ese archivo un rato (en WSL, desde la raíz):

   ```bash
   mkdir -p /tmp/apk && cp entregas/corazon-chilango-*.apk /tmp/apk/corazon-chilango.apk
   docker run --rm -d --name descarga-apk -p 8099:8000 -v /tmp/apk:/srv:ro python:3.12-slim python -m http.server 8000 -d /srv
   ```

   En el teléfono abra `http://<IP de la computadora>:8099/corazon-chilango.apk`. Al terminar:
   `docker stop descarga-apk`.
2. **Permitir la instalación.** Al abrir el archivo, Android pide permiso para «instalar apps desconocidas»; acéptelo
   para esa app (el explorador de archivos o el navegador).
3. **Conectar con el servidor.** Abra Corazón Chilango. En la pantalla de entrada toque «Servidor», escriba
   `http://192.168.1.50:8000` (con su dirección) y toque «Probar y guardar». La app guarda esa dirección; si la IP de
   la computadora cambia, se escribe de nuevo sin reinstalar.
4. **Entrar.** Elija un usuario de prueba, como en la demo.

## 6. Al terminar

```powershell
Remove-NetFirewallRule -DisplayName "Corazon Chilango API (demo)"
```

Y en WSL: `docker compose stop voz` (y `docker compose stop api` si ya no la usa). No use `docker compose down`.

## Si algo falla

| Qué pasa | Qué revisar |
|----------|-------------|
| «No pudimos conectarnos» | Que el teléfono y la computadora estén en el mismo Wi-Fi, que la red sea privada, la regla del firewall (paso 3) y la dirección, con `http://` y `:8000` |
| No aparece «Toque y hable» | El servicio de voz está apagado: levántelo (paso 2). Mientras tanto se puede escribir |
| Cochi habla con una voz robótica | Sin el servicio de voz, Cochi usa la voz del teléfono. Con el servicio prendido, use la voz de Kokoro |
| El micrófono no graba | Permiso del micrófono en Ajustes de Android → Apps → Corazón Chilango → Permisos |
| Cochi no se oye | Suba el volumen de **multimedia** (no el del timbre). Si dejó de oírse después de grabar, revise que el APK sea del 26/11 o más reciente (vea «Arreglo del 26/11») |
| No suena el aviso del medicamento | Que la persona tenga activo «Recordatorios de medicamentos» y haya tocado «Permitir avisos» en «Mis medicamentos»; en Ajustes de Android → Apps → Corazón Chilango → Notificaciones, que estén permitidas y el canal «Recordatorios de medicamentos» tenga sonido; que el teléfono no esté en «No molestar». Puede llegar unos minutos tarde con ahorro de batería |
| La API dice «1 enviados» pero el aviso push no llega, o llega tarde | En Ajustes de Android → Apps → Corazón Chilango: notificaciones permitidas, canal «Avisos de Corazón Chilango» con sonido, y **Batería → Sin restricciones**. Algunas marcas no entregan avisos a una app que se cerró a la fuerza (deslizándola en recientes) hasta abrirla otra vez; que el teléfono no esté en «No molestar» ni en ahorro de batería extremo |
| Cochi contesta con el guion aunque la IA esté prendida | La API lee `api/.env` solo al arrancar: después de cambiar `COCHI_IA`, `docker compose restart api` (no borra los datos) |

## Qué probar

Lista para revisar el APK después de instalarlo o de compilar uno nuevo. La última columna es la prueba del equipo
del 26/11 (filas 1 a 10), del 28/11 con el APK 0.2.0 (filas 11 a 16), del 28/11 con el APK 0.3.0 (filas 17 a 21) y del
28/11 con el APK 0.4.0 en modo real (filas 22 a 28) y la del 29/11 con el APK 0.6.0 (filas 29 a 43; las 29 a 35 son de P22); las filas 44 a 52 son para el APK 0.7.0 (P24), en un teléfono con Android 16 y la computadora del equipo por Wi-Fi.

| # | Qué hacer | Qué debe pasar | Resultado |
|---|-----------|----------------|-------|
| 1 | Entrada → «Servidor» → escribir la dirección → «Probar y guardar» | Dice que se conectó. Al cerrar y abrir la app, la dirección sigue ahí | Funcionó |
| 2 | Entrar como persona mayor e iniciar una plática | Cochi saluda por voz | Funcionó |
| 3 | «Toque y hable», decir una frase y callarse | La grabación termina sola a los 4.5 s de silencio y aparece lo que dijo | Funcionó |
| 4 | Repetir el paso 3 varias veces | Cochi se sigue oyendo después de cada grabación | Funcionó (después del arreglo, ver abajo) |
| 5 | Ajustes → voz de Cochi → cambiar entre dora y alex | La siguiente respuesta suena con la voz elegida | Funcionó |
| 6 | Con `COCHI_IA=true` en `api/.env` (y la API reiniciada), platicar | Respuestas más naturales; si la IA tarda, contesta el guion | Funcionó |
| 7 | Decir una frase de crisis | Cochi pasa a los textos de crisis y el botón de la Línea de la Vida queda fijo | Funcionó |
| 8 | Tocar SOS | Se abre el marcador del teléfono con 911, sin llamar solo | Funcionó |
| 9 | Escenarios 1 a 5 de `docs/05_guion_demo.md`, entrando como familiar, persona mayor y Coordinación | Lo mismo que en la demo del navegador | Funcionó, en un recorrido general |
| 10 | Configuración inicial de un usuario nuevo → agregar un familiar con un dato mal | Debajo del campo dice qué revisar (#38) | Funcionó |
| 11 | P19 · Persona mayor → Ajustes → «Mis medicamentos» → «Permitir avisos» | Android pregunta si la app puede mostrar notificaciones; al aceptar, desaparece la tarjeta | Funcionó (28/11) |
| 12 | P19 · Agregar un medicamento a 2 o 3 minutos de la hora **real** del teléfono y cerrar la app | A esa hora suena un aviso «Hora de su medicamento» con el nombre y la hora, también con la pantalla bloqueada | Funcionó (28/11) |
| 13 | P19 · Lucía → Panel → «Proponer un medicamento»; luego Carmen → «Mis medicamentos» → «Sí, agregarlo» | La propuesta aparece para Carmen y solo avisa después de que ella la confirma | Funcionó (28/11) |
| 14 | P19 · Lucía → Panel: tocar una semana, cambiar a 4 semanas, «Ver en texto» | Cada día con su palabra, 4 filas por gráfica y la versión en texto; la leyenda fija siempre arriba | Funcionó (28/11) |
| 15 | P19 · Lucía → Panel → «Ver los eventos de Carmen» → filtros | Día por día con hora; sin lo que se platicó | Funcionó (28/11) |
| 16 | P19 · Platicar más simple: saludo, «Toque y hable» grande, próximo recordatorio y SOS | Los permisos y «Dejar de compartir» están en Ajustes | Funcionó (28/11) |
| 17 | P20 · Tocar una caja de texto en la plática con Cochi, en «Agregar contacto» (los últimos campos) y en «Así me gusta platicar» → «Agregar algo» | El teclado no tapa lo que se escribe: la caja sube con el teclado; en la plática, pegada a él y con la última burbuja a la vista (#43) | Funcionó (28/11) |
| 18 | P20 · Carmen → Ajustes → «Mis medicamentos» → «Agregar»: escribir la hora «1930», luego «+ 15 min» y «Guardar» | Aparece «19:30» con los dos puntos solos, luego «19:45»; con «2575» dice que esa hora no existe y no deja guardar (#41) | Funcionó (28/11) |
| 19 | P20 · Lucía → Contactos → «Agregar contacto», teléfono «5500000403» | Solo acepta números, hasta 10; si faltan dice cuántos; el contacto se agrega (#42) | Funcionó (28/11) |
| 20 | P20 · Carmen → «Así me gusta platicar» → «Agregar algo» → «Cómo le llamo»; y Lucía → Panel → «Cómo le gusta platicar a Carmen» → «Proponer algo» | Cochi la saluda con el nombre nuevo en la siguiente plática; lo que propone Lucía le aparece a Carmen para decir «Sí» o «No» (#44) | Funcionó (28/11) |
| 21 | P20 · Repetir la fila 12 (un medicamento a 2 o 3 minutos de la hora real) y anotar cuánto tarda el aviso | Suena; si llega tarde, anotar cuántos minutos para decidir en P21 (#45) | Funcionó (28/11): sonó a la hora exacta, sin retraso |
| 22 | P21 · Con la API en modo real (paso 2b): abrir la app → «Soy la persona mayor» → nombre, teléfono (p. ej. 5500000012) y PIN de 8 dígitos dos veces → aviso → «Acepto el aviso y crear mi cuenta» | Sin usuarios de prueba ni Panel; sigue la configuración con Cochi | Funcionó (28/11) |
| 23 | P21 · Cerrar la app por completo y abrirla de nuevo; luego Ajustes → «Cerrar sesión» → «Sí, cerrar sesión» | Al reabrir entra directo, sin pedir el PIN; después de cerrar sesión vuelve «¿Quién va a registrarse?» | Funcionó (28/11) |
| 24 | P21 · «Soy familiar o cuidador»: sus datos (correo `…@ejemplo.com`), los de otra persona mayor con su PIN, el aviso | Ve «Esperando que {nombre} confirme», nada de sus señales | Funcionó (28/11) |
| 25 | P21 · En «Esperando…» → «Agregar a otro familiar» → «Compartir el código» | Se abre WhatsApp o mensajes con el código; vence en 72 h | Funcionó (28/11) |
| 26 | P21 · Cerrar sesión → «Tengo un código de invitación» → el código (en minúsculas también sirve) y una contraseña | Entra; ve «Ya está en la lista de…», sin datos | Funcionó (28/11) |
| 27 | P21 · Cerrar sesión → «Ya tengo cuenta» → la persona del paso 24 con su teléfono y PIN | Primero el aviso; luego la configuración; en la plática Cochi dice «{cuidador} le ayudó a registrarse… ¿Quiere que vea cómo ha estado?»; con «Sí», el cuidador ve el Panel | Funcionó (28/11) |
| 28 | P21 · Como el cuidador (ya principal): Cuenta → «Cambiar el PIN de {nombre}»; luego la persona platica | Con el PIN nuevo entra; Cochi le dice «Le cuento que {cuidador} cambió su PIN el…» una sola vez | Funcionó (28/11) |
| 29 | P22 · Cualquier vista con datos (Alertas, Panel, Mi familia, Platicar…): deslizar hacia abajo | Aparece el indicador de carga y los datos se actualizan al momento (#56) | Funcionó (29/11, APK 0.6.0) |
| 30 | P22 · Como familiar, dejar la app abierta en Alertas mientras la persona pide «avísale a {nombre} que me llame» | El aviso aparece en menos de 15 s, o al deslizar (#53) | Funcionó (29/11, APK 0.6.0) |
| 31 | P22 · Persona mayor → Mi familia → «Llamar a {nombre}» | Se abre el marcador con los 10 dígitos, sin +52 (#55, #57) | Funcionó (29/11, APK 0.6.0) |
| 32 | P22 · Mi familia → «Pedir a {nombre} que me llame» → «Sí, pedirlo» | «Listo, le avisé…»; al familiar le llega el aviso (#55) | Funcionó (29/11, APK 0.6.0) |
| 33 | P22 · Agregar un contacto con un celular real del equipo (10 dígitos, sin +52) | Se acepta y se muestra «55 1234 5678» (#57) | Funcionó (29/11, APK 0.6.0) |
| 34 | P22 · En la plática, nombrar a un familiar que está en la lista pero sin acceso («avísale a Fer…») | Cochi dice que todavía no puede recibir avisos y pregunta si le da acceso; el aviso no se va a otra persona (#54) | Funcionó (29/11, APK 0.6.0) |
| 35 | P22 · Una frase de crisis y luego varias respuestas cortas («no sé», «ajá») | Después del aviso, Cochi dice una frase de acompañamiento distinta cada vez; la guía de seguridad vuelve solo con otra frase de crisis (#58) | Funcionó (29/11, APK 0.6.0) |
| 36 | P23 · Modo real, como familiar (o Coordinación): al entrar, la tarjeta «Avisos en este teléfono» → «Permitir avisos» | Android pregunta el permiso; la tarjeta desaparece (con «Ahora no» se oculta hasta volver a abrir la app) | Funcionó (29/11, APK 0.6.0) |
| 37 | P23 · Con la app del familiar **cerrada**, la persona pide «avísale a {nombre} que me llame» y confirma | En segundos llega «Corazón Chilango · Tiene un aviso nuevo. Ábralo en la app.», sin nombres; al tocarlo abre Alertas con el aviso | Con observaciones (29/11): el aviso salió, pero tardó o no llegó. Un solo teléfono pasó por todas las cuentas y al cerrar sesión se borra (#68). Volver a probar con el protocolo de §2b |
| 38 | P23 · Con la app del familiar abierta en otra pestaña (Cuenta), llega otro aviso y se toca | Abre Alertas | Con observaciones (29/11): el aviso salió, pero tardó o no llegó. Un solo teléfono pasó por todas las cuentas y al cerrar sesión se borra (#68). Volver a probar con el protocolo de §2b |
| 39 | P23 · El familiar cierra sesión; la persona pide otro aviso | A ese teléfono ya no le llega el aviso push (lo ve al entrar de nuevo) | Con observaciones (29/11): el aviso salió, pero tardó o no llegó. Un solo teléfono pasó por todas las cuentas y al cerrar sesión se borra (#68). Volver a probar con el protocolo de §2b |
| 40 | P23 · Como principal, agregar un contacto con un correo real del equipo | Se acepta; bajo el código dice «También se lo mandamos a {nombre} por correo» y el correo llega (sin nombres) | Funcionó (29/11, APK 0.6.0) |
| 41 | P23 · Persona mayor: Entrar → «Olvidé mi PIN» → su teléfono → «Mandar código» | Llega un correo con 8 números al familiar que la registró (o a su principal); la pantalla no dice a qué correo | Funcionó (29/11, APK 0.6.0) |
| 42 | P23 · Escribir el código y el PIN nuevo dos veces → «Poner mi PIN nuevo y entrar»; luego platicar | Entra; Cochi dice «Le cuento que su PIN se cambió el…, con un código que llegó por correo. Si no fue usted, avísele a su familia.» una sola vez | Funcionó (29/11, APK 0.6.0) |
| 43 | P23 · La persona mayor (modo real) | No aparece la tarjeta de avisos ni le llegan avisos push de sus alertas | Funcionó (29/11, APK 0.6.0) |
| 44 | P24 · Avisos push otra vez (#68), modo real: el familiar entra en **un** teléfono y no cierra sesión (puede cerrar la app); la persona platica en **otro** teléfono o en la web y pide «avísale a {nombre} que me llame» | En segundos llega «Corazón Chilango · Tiene un aviso nuevo. Ábralo en la app.» En la consola de la API: `corazon.push · Avisos push: 1 enviados, 0 teléfonos borrados, 0 con error; … s desde la alerta…` | Funcionó (29/11, APK 0.7.0) |
| 45 | P24 · Tocar ese aviso con la app cerrada, y otra vez con la app abierta en otra pestaña | Abre Alertas, con la alerta nueva | Funcionó (29/11, APK 0.7.0) |
| 46 | P24 · El familiar cierra sesión; la persona pide otro aviso | No llega aviso; en la consola: `Avisos push: 1 por avisar sin teléfono registrado…` | Funcionó (29/11, APK 0.7.0) |
| 47 | P24 · #69: con una alerta que tiene el principal, la persona pide «avísale a {alterno}»; el alterno abre la alerta y toca «No puedo atender» | Pide confirmar con «La alerta sigue con quien la tiene ahora…»; la alerta sigue con el principal y el alterno la ve en solo lectura | Funcionó (29/11, APK 0.7.0) |
| 48 | P24 · #69: el principal escribe un motivo y toca «Descarté» | Pregunta «¿Descartar la alerta?» y dice que la cierra y ya no pasa a nadie más (con «No puedo atender» sugerido); «Cancelar» no registra nada | Funcionó (29/11, APK 0.7.0) |
| 49 | P24 · #70, en la **demo** (por el reloj): Carmen elige «Coordinación CC» como contacto para momentos difíciles en Ajustes → Permisos y dice la frase de prueba de R4 alta; luego Panel de demo → adelantar 2 h | La alerta pasa a Lucía («Sin respuesta»); como Coordinación, la tarjeta dice «Pasó a Lucía, de su familia, el…» y aún puede registrar lo que hizo | Funcionó (29/11, APK 0.7.0) |
| 50 | P24 · #72, modo real: un cuidador registra a la persona; ella entra, hace la configuración (en el contacto solo ve «Nadie por ahora» y Coordinación, con la nota de que su familia aparecerá después) y en la plática autoriza al cuidador con «Sí» | Cochi pregunta «Una cosa más: si un día me dice que no quiere vivir, ¿quiere que {nombre} sea a quien le aviso primero?»; con «Sí», en Ajustes → Permisos queda elegido | Funcionó (29/11, APK 0.7.0) |
| 51 | P24 · #72: en Mi familia, la persona da acceso a un contacto que ya activó su cuenta (o aprueba una solicitud) cuando su contacto para momentos difíciles es «Nadie» o Coordinación | Pregunta «¿Quiere que {nombre} sea su contacto para momentos difíciles?»; «Ahora no» no cambia nada | Funcionó (29/11, APK 0.7.0) |
| 52 | P24 · El nombre de Coordinación en la app (perfil, Permisos, alertas del familiar) | Dice «Coordinación CC» en todas partes | Funcionó (29/11, APK 0.7.0) |

**Prueba del 28/11 en modo real (APK 0.4.0).** Todo funcionó. Dos observaciones quedan para la siguiente fase
(`docs/DECISIONES_PENDIENTES.md` §K): las alertas tardaron un poco más en verse (#53) y un aviso pedido en la plática
(«avísale a Violeta…») no apareció en el panel de Violeta (#54).

El aviso del medicamento usa la hora **real** del teléfono, no la hora de demo del Panel: es el teléfono el que avisa.

**Arreglo del 26/11.** En la primera prueba, la voz de Cochi se oyó al principio y después dejó de oírse, aunque la
computadora sí mandaba cada audio. La causa: la grabadora cambiaba el modo de audio del teléfono antes y después de
grabar, y en Android eso le quitaba el sonido a la app. Ahora solo lo hace en iPhone, donde sí hace falta.

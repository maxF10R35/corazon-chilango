# Configurar los avisos push y el correo (P23)

Esta guía es de P23. Sirve para que la API mande **avisos push** a los teléfonos (con Firebase Cloud Messaging, de
Google) y **correos** (códigos de invitación y «Olvidé mi PIN»). Sin esta configuración la app funciona igual: los
avisos se ven al abrirla y el código de invitación se comparte a mano.

**Qué sale a otras empresas.** A Google (Firebase) solo el identificador del teléfono y el texto fijo «Corazón Chilango:
tiene un aviso nuevo. Ábralo en la app.», sin nombres ni nada de la persona. Al servicio de correo, el correo con el
código. Nunca nada de las pláticas. Hay que agregarlas al aviso de privacidad (`DECISIONES_PENDIENTES` #46).

**Dónde van las claves.** Solo en `api/.env` y en `api/secretos/` (las dos fuera de git). Nunca en el código, en los
documentos ni en un mensaje.

## 1. Proyecto de Firebase (avisos push)

Con una cuenta de Google del equipo, gratis (el plan «Spark» alcanza):

1. Abra <https://console.firebase.google.com> → **Crear un proyecto**. Nombre: `corazon-chilango`. Google Analytics:
   **no** hace falta (desactívelo).
2. En el proyecto, toque el ícono de **Android** («Agregar app»):
   - **Nombre del paquete de Android**: `mx.corazonchilango.app` (exactamente así; es el del APK).
   - Apodo: `Corazón Chilango`. El certificado SHA-1 no hace falta.
   - **Descargue `google-services.json`** y guárdelo en `app/google-services.json`. Los demás pasos del asistente
     (agregar el SDK) no hacen falta: Expo lo hace al compilar.
3. **Configuración del proyecto** (el engrane) → pestaña **Cloud Messaging**: revise que diga «API de Firebase Cloud
   Messaging (V1): **Habilitada**». Si dice inhabilitada, toque los tres puntos → «Administrar API en Google Cloud
   Console» → **Habilitar**.
4. **Configuración del proyecto** → pestaña **Cuentas de servicio** → **Generar nueva clave privada** → Generar. Se
   descarga un archivo `.json`: **es secreto**. Guárdelo como `api/secretos/firebase.json` (Google le pone un nombre
   largo, como `corazon-chilango-…-firebase-adminsdk-….json`: cámbielo, o escriba ese nombre en el paso 5).
5. En `api/.env` agregue (sin comillas; `/code/` es la carpeta `api/` vista desde el contenedor):
   ```
   FIREBASE_CREDENCIALES=/code/secretos/firebase.json
   ```
6. Reinicie la API (`docker compose restart api`, o la de modo real) y compile el APK de nuevo (`./tools/compilar_apk.sh`):
   el APK toma `app/google-services.json` al compilar.

`api/secretos/` y `app/google-services.json` están en `.gitignore`. Si la clave de servicio se filtra, en el mismo
lugar (Cuentas de servicio) se borra y se genera otra.

## 2. Correo de pruebas (Gmail personal)

Para esta etapa basta un Gmail del equipo; si el proyecto crece, se cambia por un correo empresarial o un servicio de
correo (solo cambian los datos de `api/.env`). Gmail permite unos 500 correos al día.

1. En <https://myaccount.google.com> → **Seguridad** → active la **Verificación en dos pasos** (es requisito).
2. En la misma sección, **Contraseñas de aplicaciones** (o busque «contraseñas de aplicaciones» arriba) → nombre:
   `Corazón Chilango` → **Crear**. Copie la contraseña de 16 letras: **es secreta** y solo sirve para esto.
3. En `api/.env` agregue:
   ```
   SMTP_SERVIDOR=smtp.gmail.com
   SMTP_PUERTO=587
   SMTP_USUARIO=su.correo@gmail.com
   SMTP_CLAVE=la-contraseña-de-16-letras
   SMTP_REMITENTE=Corazón Chilango <su.correo@gmail.com>
   ```
4. Reinicie la API.

Para revocarla: en «Contraseñas de aplicaciones», borrar `Corazón Chilango`.

## 3. Probar sin mandar correos de verdad

- **Pruebas automáticas**: usan un correo y un FCM falsos; nunca sale nada, aunque `api/.env` tenga Firebase y Gmail.
  Las pruebas en pantalla (`./e2e/correr.sh`) tampoco: su API los tiene apagados.
- **Buzón de pruebas en la computadora** (Mailpit, en Docker): recibe los correos que manda la API y los muestra en el
  navegador, sin mandarlos a nadie. Sirve para ver cómo se ven antes de usar Gmail:
  ```bash
  docker compose --profile correo up -d mailpit        # el buzón: http://localhost:8025
  docker compose run --rm api python -m scripts.probar_correo --buzon fer@ejemplo.com
  ```
  Para que la API (demo o modo real) mande al buzón en lugar de a Gmail, agregue al levantarla
  `-e SMTP_SERVIDOR=mailpit -e SMTP_PUERTO=1025 -e SMTP_USUARIO=`. Se apaga con `docker compose stop mailpit`.
- **Un correo real a usted mismo**: con Gmail configurado, manda un correo de prueba solo a la dirección que escriba:
  ```bash
  docker compose run --rm api python -m scripts.probar_correo su.correo@gmail.com
  ```
  Si falla, solo dice el tipo de error (p. ej. `SMTPAuthenticationError`: revise la contraseña de aplicación).

## 4. Qué manda la app y cuándo

- **Aviso push**: cuando una alerta queda notificada a un familiar o a Coordinación con sesión abierta en un teléfono
  con permiso de avisos (al crearse, al escalar o a todos en una R4 inminente). Una vez por alerta y persona. Texto fijo.
- **Correo con el código de invitación**: en modo real, al agregar un familiar (además de mostrarse en pantalla).
- **Correo de «Olvidé mi PIN»**: al cuidador que registró a la persona, si ella lo autorizó; si no, a su familiar
  principal. Hasta 3 por hora.
- En la **demo** no se manda ningún correo, y a los correos ficticios `@ejemplo.com` nunca se les manda por Gmail.
- Los correos no llevan nombres; el aviso push tampoco.
- En la consola de la API (`corazon.push`) queda una línea por cada tanda de avisos: cuántos salieron, cuántos fallaron
  (con el código de Firebase) y cuánto tardaron desde la alerta, o cuántos no salieron porque esa persona no tenía
  sesión abierta en un teléfono. Nunca nombres, teléfonos ni tokens (cómo leerlas: `docs/INSTALAR_APK.md` §2b).

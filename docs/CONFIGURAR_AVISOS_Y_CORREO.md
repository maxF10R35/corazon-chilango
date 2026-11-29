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
   descarga un archivo `.json`: **es secreto**. Guárdelo como `api/secretos/firebase.json`.
5. En `api/.env` agregue (sin comillas):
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

- **Pruebas automáticas**: usan un correo y un FCM falsos; nunca sale nada.
- **Buzón de pruebas en la computadora** (Mailpit, en Docker): recibe los correos que manda la API y los muestra en el
  navegador, sin mandarlos a nadie. Sirve para ver cómo se ven antes de usar Gmail (se agrega en P23 paso B).
- **Un correo real a usted mismo**: con Gmail configurado, `scripts/probar_correo.py` manda un correo de prueba a la
  dirección que usted escriba (se agrega en P23 paso B).

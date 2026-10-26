# Semi-Social

## Alcance del integrante 2

Este backend implementa el perfil persistido en RDS, publicaciones, comentarios,
usuarios, amistades y chat en tiempo real. Sus rutas y objetos siguen
`frontend/CONTRATO_API.md` y `frontend/src/api/real.js`.

Tecnologias:

- Node.js 22, TypeScript y Express 5.
- PostgreSQL/RDS.
- WebSocket nativo mediante `ws`.
- PostgreSQL `LISTEN/NOTIFY` para comunicar las dos instancias EC2.
- JWT local solo para desarrollo mientras el Integrante 4 conecta Cognito.

## Inicio local

Desde `Proyecto/backend`:

```bash
npm install
cp .env.example .env
# Configurar .env sin versionarlo
npm run db:check
npm run db:migrate
npm run lint
npm run build
npm test
npm run smoke
npm run smoke:http
npm run smoke:socket
npm run dev
```

El backend escucha por defecto en `http://127.0.0.1:3000`. La comprobacion de
salud se encuentra en `GET /health`.

## Contrato REST

Las rutas del integrante 2 son:

- `GET /users/me`
- `PUT /users/me`
- `GET /users?scope=non-friends`
- `GET /friends`
- `GET /friends/requests`
- `POST /friends/requests`
- `PUT /friends/requests/:requestId`
- `GET /posts`
- `POST /posts`
- `POST /posts/:postId/comments`
- `GET /chat/:friendId/messages`
- `POST /chat/:friendId/messages`

Las rutas protegidas reciben `Authorization: Bearer <token>`. Todos los errores
REST usan el formato:

```json
{ "message": "Descripcion del error" }
```

Los usuarios públicos contienen solamente `id`, `fullName`, `username` y
`photoUrl`. Correo, DPI y credenciales solo aparecen en el perfil propio.

## WebSocket

La conexion nativa usa exactamente:

```text
ws://127.0.0.1:3000/ws?token=<token>
```

Mensaje del cliente:

```json
{ "type": "message", "to": "uuid-amigo", "content": "Hola" }
```

Mensaje del servidor al remitente y al destinatario:

```json
{
  "type": "message",
  "message": {
    "id": "uuid",
    "from": "uuid-remitente",
    "to": "uuid-destinatario",
    "content": "Hola",
    "createdAt": "2026-10-25T07:30:00.000Z"
  }
}
```

El servidor valida el token durante el upgrade y comprueba la amistad antes de
guardar. Primero inserta el mensaje en RDS y luego ejecuta `pg_notify` dentro de
la misma transaccion. Cada instancia mantiene un `LISTEN semi_social_chat` y
entrega la notificacion solo a sus conexiones locales. Esto permite que amigos
conectados a EC2 distintas reciban el mismo evento sin agregar otro servicio AWS.

## Autenticacion e identidad

`TokenVerifier` desacopla los controladores del proveedor de identidad:

- `AUTH_TOKEN_PROVIDER=local-jwt` valida JWT propios durante desarrollo.
- `AUTH_TOKEN_PROVIDER=cognito` rechaza las solicitudes hasta que el Integrante
  4 conecte un verificador real de Cognito.
- El servidor impide usar `local-jwt` en produccion.

Las rutas `/auth/*` heredadas solo se montan en desarrollo cuando
`ENABLE_LOCAL_AUTH=true`. Son soporte para pruebas locales, no una segunda
implementacion de Cognito.

La actualizacion de perfil usa `IdentityProfileGateway`:

- `local-rds` valida la contraseña MD5 exigida por la rubrica durante desarrollo.
- `cognito` responde explicitamente que la sincronizacion del Integrante 4 esta
  pendiente.
- `local-rds` no se permite en produccion.

## Dependencias de otros integrantes

- Integrante 1: infraestructura EC2, ALB, grupos de seguridad y configuracion
  final de RDS.
- Integrante 3: API Gateway/Lambda/S3, Rekognition, Translate y Lex.
- Integrante 4: Cognito, verificacion de su token y sincronizacion de perfil.

`POST /posts` usa una interfaz `ImageLabelGateway`. Mientras Rekognition no este
conectado responde `503` en vez de inventar etiquetas. `/translate` y
`/bot/message` responden `501` con un mensaje explicito hasta recibir las
integraciones del Integrante 3. La carga de archivos no se duplica en este
backend; el frontend la dirige al API Gateway acordado.

## RDS

La migracion inicial crea las tablas sociales. La migracion
`002_profile_image_url.sql` agrega la URL pública o prefirmada del perfil que
exige el contrato.

La RDS de pruebas usa PostgreSQL `5432`. El usuario entregado no puede crear
schemas, por lo que el `.env` local utiliza `DB_SCHEMA=public`. En la RDS final se
recomienda otorgar al usuario de la aplicacion un schema dedicado.

Las credenciales viven solo en `backend/.env`, ignorado por Git.

## Git

El trabajo se mantiene en `feature/i2-backend-realtime`. No se realiza `push` ni
merge hacia `develop` automáticamente.

# Integrante 4

Reporte de Avances y Requerimientos - Integrante 4 (Seguridad e Identidad)
Este documento resume las configuraciones en AWS y las modificaciones en el código del backend que ya he completado para cubrir la autenticación, biometría y seguridad del proyecto. También detallo los recursos que necesito de cada uno para poder integrar y probar todo el flujo.

## 1. Lo que ya se completó (AWS y Código)

Gestión de IAM: Ya están creados los usuarios IAM para cada rol del proyecto con las políticas de AWS estrictamente necesarias según el principio de menor privilegio requerido en la rúbrica.

Amazon Cognito: Se creó el User Pool y el App Client (sin secreto). Ya está configurado para exigir correo, nombre y DPI, y para enviar los correos de verificación automáticamente.

Middleware de Seguridad: Se reemplazó el validador de JWT local por la librería oficial de AWS (aws-jwt-verify) en el archivo token-verifier.ts. Ahora el backend exige tokens reales de Cognito.

Rutas de Autenticación (auth.routes.ts):

/register: Ahora registra al usuario en Cognito y guarda el reflejo (con la contraseña encriptada en MD5) en nuestra base de datos relacional.

/confirm y /resend-code: Enlazados con AWS Cognito.

/login: Ya valida credenciales contra AWS utilizando el flujo USER_PASSWORD_AUTH.

/face-login: Se programó la integración con el SDK de Amazon Rekognition (CompareFacesCommand) para validar la foto de la webcam contra la de S3.

Edición de Perfil (users.routes.ts): Se modificó la ruta PUT /me para que valide la contraseña actual antes de permitir cambios, sincronizando el nuevo Nombre y DPI hacia Cognito y luego a RDS.

## 2. Lo que necesito del equipo para continuar

Para poder levantar mi entorno local, probar el código que acabo de inyectar y finalizar la integración, necesito lo siguiente de cada uno:

Para el Integrante 2 (Backend)
Credenciales de la BD temporal: Por favor, compárteme los valores exactos de DB_HOST, DB_USER, DB_PASSWORD y DB_NAME de la base de datos que estás usando para pruebas. Sin esto, no puedo correr npm run db:migrate ni probar mis rutas de registro/login.

Revisión de Código: Modifiqué los archivos auth.routes.ts, users.routes.ts y token-verifier.ts para conectar el SDK de AWS. Te enviaré mi rama (o el código) para que lo unas a develop.

Para el Integrante 1 (DevOps / Infraestructura)
Nombre del Bucket S3: Cuando crees el bucket para las imágenes, confírmame el nombre exacto (ej. semi1proyecto-g#). Lo necesito para la ruta de login facial, ya que Rekognition buscará allí la foto de perfil del usuario.

Base de Datos Oficial: Cuando Amazon RDS esté configurado y accesible desde las EC2, por favor comparte las credenciales definitivas para actualizar el .env.

Para el Integrante 5 (Frontend)
WebcamCapture: Avísame cuando el componente para tomar la foto desde la página web esté listo y enviando el string en base64 al endpoint /face-login. Eso me permitirá probar la IA de biometría de principio a fin.

Documentación: Te enviaré el texto en Markdown de la sección de "Seguridad y Accesos (IAM)" para que lo incluyas en el README.md final.

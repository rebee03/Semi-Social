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

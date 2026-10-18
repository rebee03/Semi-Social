# Semi-Social

## Alcance actual

Esta carpeta contiene el trabajo del integrante 2: backend y comunicacion en
tiempo real. La prioridad actual es tener una version local verificable antes de
crear la imagen Docker o desplegar en EC2.

Tecnologias elegidas:

- Node.js 22 y TypeScript.
- Express para la API REST.
- PostgreSQL para persistencia.
- Socket.IO para chat en tiempo real.
- JWT para autenticacion local.
- MD5 para el valor local solicitado por la rubrica.

## Inicio local

Requisitos:

- Node.js 22 o superior.
- Acceso de red a PostgreSQL/RDS.
- Un usuario de base de datos con permisos para crear tablas en el esquema
  configurado.

Desde `Proyecto/backend`:

```bash
npm install
cp .env.example .env
# Editar .env sin subirlo al repositorio
npm run db:check
npm run db:migrate
npm run lint
npm test
npm run smoke
npm run smoke:http
npm run smoke:socket
npm run dev
```

La API queda disponible en `http://127.0.0.1:3000` y el endpoint de salud es
`GET /health`.

## RDS de pruebas

La conexion usada durante esta etapa fue PostgreSQL en el puerto `5432`. El
usuario de pruebas no tiene permiso para crear schemas, pero si tiene permiso
para crear tablas en `public`. Por eso el archivo local `.env` usa:

```env
DB_SCHEMA=public
```

La migracion reemplaza el schema configurado de forma segura. Para una RDS nueva
se recomienda crear un schema dedicado llamado `semi_social_i2` y otorgarle
permisos al usuario de la aplicacion. Si el usuario no puede crear schemas, se
puede usar `public` unicamente cuando la base este dedicada al proyecto.

Las credenciales reales viven solo en `backend/.env`, que esta ignorado por Git.
No deben escribirse en el README, commits, capturas ni mensajes.

## Flujo local

1. `POST /api/auth/register` registra nombre, correo, DPI y contraseña.
2. `POST /api/auth/verify-email` confirma el codigo local de seis digitos.
3. `POST /api/auth/login` devuelve un JWT.
4. El JWT se envia como `Authorization: Bearer <token>`.
5. Usuarios, solicitudes de amistad, publicaciones y comentarios se validan en
   PostgreSQL.
6. Solo el propio usuario y sus amigos pueden consultar el feed, comentar o
   abrir conversaciones.
7. Socket.IO autentica el mismo JWT y persiste cada mensaje antes de emitirlo.

## Rutas principales

- `POST /api/auth/register`
- `POST /api/auth/verify-email`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/users`
- `GET /api/users/me`
- `PATCH /api/users/me`
- `GET /api/friendships/friends`
- `GET /api/friendships/requests`
- `POST /api/friendships/:userId`
- `POST /api/friendships/requests/:requestId/accept`
- `POST /api/friendships/requests/:requestId/reject`
- `DELETE /api/friendships/requests/:requestId`
- `GET /api/posts`
- `GET /api/posts/tags?search=camp`
- `POST /api/posts`
- `GET /api/posts/:postId`
- `GET /api/posts/:postId/comments`
- `POST /api/posts/:postId/comments`
- `POST /api/media/upload` con multipart y campo `file`
- `GET /api/chat/conversations`
- `POST /api/chat/conversations/:friendId`
- `GET /api/chat/conversations/:conversationId/messages`
- `POST /api/chat/conversations/:conversationId/messages`
- `PATCH /api/chat/conversations/:conversationId/read`
- `POST /api/integrations/translate`
- `POST /api/integrations/faculty-bot`

## Socket.IO

El cliente conecta enviando el token en `auth.token`:

```ts
const socket = io('http://127.0.0.1:3000', {
  auth: { token }
});
```

Eventos disponibles:

- `chat:join` con `{ conversationId }`.
- `chat:history` con `{ conversationId }`.
- `chat:send` con `{ conversationId, body }`.
- `chat:message` emitido cuando se persiste un mensaje.
- `chat:read` con `{ conversationId }`.

## Contraseñas y Cognito

La rubrica indica MD5 para el almacenamiento de contraseñas. Por ese motivo, la
version local guarda solamente el digest MD5 en `users.password_md5`; nunca
guarda la contraseña original ni la devuelve en una respuesta.

En la etapa AWS, Cognito sera la autoridad para registro, login y verificacion de
correo. Cognito no permite recuperar su contraseña ni su hash. El campo MD5 de
RDS se mantendra solo para cumplir el criterio academico hasta que el auxiliar
confirme otra instruccion.

## Adaptadores locales y siguiente etapa

Los servicios que dependen de AWS tienen contratos locales para poder probar la
API sin bloquear el desarrollo:

- Archivos: `backend/uploads` y `GET /media/...` en lugar de S3.
- Etiquetas: etiquetas enviadas al crear la publicacion en lugar de Rekognition.
- Traduccion: respuesta local marcada con el idioma solicitado en lugar de
  Amazon Translate.
- Bot: respuestas estaticas sobre la Facultad en lugar de Amazon Lex.

La siguiente etapa reemplazara estos adaptadores por Cognito, API Gateway,
Lambda, S3, Rekognition, Translate y Lex. Luego se preparara Docker y las dos
EC2 clonadas ejecutaran este mismo backend detras del ALB.

## Git local

Rama de trabajo:

```text
feature/i2-backend-realtime
```

El trabajo se mantiene local. No se hizo `push`, y las modificaciones que
existian fuera de `Proyecto` no fueron alteradas.

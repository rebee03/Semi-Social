# Backend Node.js

Backend REST y WebSocket de Semi-Social. PostgreSQL conserva los datos sociales y una
copia MD5 de la contraseña para cumplir la rúbrica; cuando Cognito está activo, Cognito es
la autoridad que autentica la contraseña y emite el `IdToken`.

## Instalación

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run dev
```

Comandos de verificación:

```bash
npm run lint
npm run build
npm test
npm audit --omit=dev
```

## Configuración Cognito

Para la entrega:

```dotenv
NODE_ENV=production
ENABLE_LOCAL_AUTH=false
AUTH_TOKEN_PROVIDER=cognito
IDENTITY_PROFILE_PROVIDER=cognito
AWS_REGION=us-east-1
COGNITO_USER_POOL_ID=us-east-1_xxxxx
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
REKOGNITION_REGION=us-east-2
PROFILE_IMAGE_BUCKET=semi1proyecto-g12-2s2026
FACE_MATCH_THRESHOLD=90
```

El App Client debe cumplir lo siguiente:

- Inicio de sesión por correo.
- Sin client secret, porque el backend actual no calcula `SECRET_HASH`.
- Flujo `ALLOW_USER_PASSWORD_AUTH` habilitado.
- Atributos `email`, `name` y `custom:DPI` disponibles; `email` debe ser verificable y
  `custom:DPI` debe ser mutable. El nombre de los atributos personalizados distingue
  mayúsculas y minúsculas.
- Política de contraseña comunicada al frontend. La validación local acepta 8 a 128
  caracteres, pero Cognito puede imponer reglas adicionales.

Cada instancia EC2 debe tener asociado el Instance Profile `Policy-EC2-CognitoAdmin`, con permisos
`cognito-idp:AdminUpdateUserAttributes` y `cognito-idp:AdminDeleteUser` sobre el User Pool.
Para el login facial también necesita `rekognition:CompareFaces` y `s3:GetObject` sobre
`arn:aws:s3:::semi1proyecto-g12-2s2026/Fotos_Perfil/*`.
No se deben guardar claves de un usuario administrador en `.env`; el SDK usa
automáticamente las credenciales del rol.

El compañero responsable de Cognito debe proporcionar:

- Región AWS.
- User Pool ID.
- App Client ID.
- Confirmación de que el login es por correo y `USER_PASSWORD_AUTH` está habilitado.
- Nombre exacto y existencia del atributo `custom:DPI`.
- Política final de contraseñas.
- Rol o política IAM para la EC2.

Los identificadores del Pool y del App Client no son contraseñas, pero deben compartirse
por el canal del equipo. Las credenciales del usuario administrador no son necesarias para
ejecutar el backend.

## Flujo de identidad

El frontend continúa enviando `username`. El backend consulta RDS, obtiene el correo y usa
ese correo con Cognito. El login devuelve exclusivamente el `IdToken`; las rutas HTTP y
`/ws?token=...` lo validan con `aws-jwt-verify` y convierten el `sub` de Cognito al UUID
local mediante `users.cognito_sub`.

El registro mediante `POST /auth/register` crea el usuario en Cognito y su fila en RDS. No
se deben crear usuarios manualmente solo en Cognito: quedarían sin perfil social en RDS.
Si ya existen usuarios manuales, hay que crear sus filas de RDS con el `sub` correcto.

El login facial recibe `{ username, image }`, compara el JPEG contra `profile_image_key`
con Rekognition y devuelve un JWT facial firmado por el backend. Cuando Cognito esta activo,
el verificador acepta tanto sus `IdToken` como estos JWT faciales, que incluyen emisor,
audiencia y metodo de autenticacion especificos. El mismo verificador protege HTTP y `/ws`.
`ALLOW_CUSTOM_AUTH` no es necesario para este flujo.

`POST /bot/message` no exige token porque el frontend muestra el chatbot antes del login.

## Etiquetas de publicaciones

La carga de imágenes y `DetectLabels` se ejecutan en API Gateway y Lambda, no en la EC2.
La Lambda devuelve `{ key, url, labels }` y el frontend debe crear la publicación con:

```json
{
  "imageKey": "Fotos_Publicadas/imagen.jpg",
  "imageUrl": "https://bucket.s3.amazonaws.com/Fotos_Publicadas/imagen.jpg",
  "description": "Descripción opcional",
  "labels": ["Person", "Outdoors"]
}
```

`POST /posts` acepta hasta 10 etiquetas de 100 caracteres, elimina duplicados y las guarda
en `tags` y `post_tags`. Si `labels` no se envía, utiliza un arreglo vacío.

## Usuario de prueba

Se puede crear un usuario confirmado en Cognito y RDS con una imagen pública ya existente:

```bash
TEST_USER_USERNAME=demo \
TEST_USER_EMAIL=demo@example.com \
TEST_USER_PASSWORD='Demo123!' \
TEST_USER_FULL_NAME='Usuario Demo' \
TEST_USER_DPI=1234567890101 \
TEST_USER_PHOTO_KEY='Fotos_Perfil/demo.jpg' \
TEST_USER_PHOTO_URL='https://bucket.s3.amazonaws.com/Fotos_Perfil/demo.jpg' \
npm run user:create-test
```

El rol o usuario que ejecute este script necesita además
`cognito-idp:AdminCreateUser`, `cognito-idp:AdminSetUserPassword` y
`cognito-idp:AdminGetUser`. El script puede repetirse para actualizar el mismo usuario.

## Base de datos

Para una base nueva puede ejecutarse el archivo consolidado:

```bash
psql "$DATABASE_URL" -f database/schema.sql
```

Para una base existente use `npm run db:migrate`. El esquema predeterminado es
`semi_social_i2` y puede cambiarse con `DB_SCHEMA` al usar el migrador.

## Imagen de contenedor con Podman

Construya desde `backend/` y publique una etiqueta inmutable o asociada al commit:

```bash
podman login docker.io
podman build --platform linux/amd64 -t docker.io/USUARIO/semi-social-backend:VERSION .
podman push docker.io/USUARIO/semi-social-backend:VERSION
```

El archivo `.env` no se incluye en la imagen. En cada EC2 debe existir un archivo privado
con `NODE_ENV=production`, `HOST=0.0.0.0`, Cognito y RDS. El target group actual utiliza
el puerto 80, por lo que el contenedor se ejecuta con:

```bash
sudo podman pull docker.io/USUARIO/semi-social-backend:VERSION
sudo podman run -d \
  --name semi-social-backend \
  --restart=unless-stopped \
  --env-file /opt/semi-social/backend.env \
  -p 80:3000 \
  docker.io/USUARIO/semi-social-backend:VERSION
```

Use exactamente la misma etiqueta en las dos EC2. Las migraciones se ejecutan una sola vez
antes del despliegue y no forman parte del arranque del contenedor.

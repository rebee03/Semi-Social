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
PROFILE_IMAGE_BUCKET=semi1proyecto-g12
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

La instancia EC2 debe usar un IAM Role con permisos
`cognito-idp:AdminUpdateUserAttributes` y `cognito-idp:AdminDeleteUser` sobre el User Pool.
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

El login facial responde `501` hasta implementar `CUSTOM_AUTH` en Cognito con las Lambdas
`DefineAuthChallenge`, `CreateAuthChallenge` y `VerifyAuthChallengeResponse`. Generar un
JWT local después de Rekognition no sirve en producción porque las demás rutas validan
solamente `IdToken` de Cognito.

`POST /bot/message` no exige token porque el frontend muestra el chatbot antes del login.

## Usuario de prueba

Mientras no exista el endpoint de carga de imágenes, se puede crear un usuario confirmado
en Cognito y RDS con una imagen pública ya existente:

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

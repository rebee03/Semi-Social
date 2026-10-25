# Backend Python de Semi-Social

Implementacion FastAPI compatible con `frontend/CONTRATO_API.md` y con el backend Node.js.
Ambos servicios usan el esquema PostgreSQL `semi_social_i2` y el canal
`semi_social_chat`, por lo que pueden ejecutarse al mismo tiempo y compartir datos.

## Desarrollo

Requiere Python 3.14 y acceso a PostgreSQL.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
cp .env.example .env
.venv/bin/python -m scripts.migrate
.venv/bin/uvicorn app.main:app --reload --port 3001
```

El frontend debe apuntar `VITE_API_URL` a `http://localhost:3001` y `VITE_WS_URL` a
`ws://localhost:3001/ws`. Las rutas no llevan el prefijo `/api`.

## Verificacion

```bash
.venv/bin/ruff check .
.venv/bin/pytest -q
```

Las pruebas locales no requieren RDS. Para validar el esquema compartido:

```bash
RUN_RDS_TESTS=true .venv/bin/pytest -q -m rds
```

Para comparar las formas JSON de ambos backends en ejecucion:

```bash
NODE_API_URL=http://node:3000 \
PYTHON_API_URL=http://python:3001 \
COMPAT_AUTH_TOKEN='<token>' \
.venv/bin/pytest -q -m cross_backend
```

Para verificar un mensaje entre dos instancias, una URL puede pertenecer a Node y la otra
a Python. Los usuarios de los tokens deben ser amigos:

```bash
WS_INSTANCE_A_URL=ws://node:3000/ws \
WS_INSTANCE_B_URL=ws://python:3001/ws \
WS_SENDER_TOKEN='<token-a>' \
WS_RECIPIENT_TOKEN='<token-b>' \
WS_RECIPIENT_ID='<uuid-b>' \
.venv/bin/pytest -q -m infrastructure
```

## Produccion

La imagen se construye con `docker build -t semi-social-backend-python .`. Todas las
instancias deben recibir la misma configuracion de RDS, `DB_SCHEMA` y proveedores de
identidad. El ALB debe permitir upgrade de WebSocket para `/ws`.

PostgreSQL `LISTEN/NOTIFY` distribuye cada mensaje persistido a las conexiones locales de
cada instancia. No se requiere afinidad de sesion del ALB. `NOTIFY` ocurre dentro de la
misma transaccion que inserta el mensaje y solo se entrega despues del commit.

`local-jwt` y `local-rds` son proveedores exclusivos de desarrollo. La aplicacion rechaza
esa configuracion si `ENVIRONMENT=production`; Cognito debe ser integrado por el
Integrante 4. Rekognition, Translate y Lex responden `501` hasta la integracion del
Integrante 3, sin datos simulados.

Las migraciones base son equivalentes a las de Node y comparten `schema_migrations`.
Python agrega restricciones de unicidad para solicitudes pendientes y nombres de usuario.
Deben ejecutarse una sola vez por ambiente antes de desplegar nuevas instancias.

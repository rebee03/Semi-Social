# Semi-Social: Frontend

Interfaz web del Proyecto 1 de Seminario de Sistemas 1. Está hecha con **React + Vite** y se publicará como sitio estático en S3.

> **Responsable:** Integrante 5 (Frontend)
> **Última actualización:** 25 de octubre de 2026
> **Estado:** la app está completa en **modo demo** (datos simulados). Falta conectarla a los servicios reales de AWS cuando estén listos.

---

## 1. Resumen del avance

| Módulo | Pantalla | Modo demo | Con AWS | Depende de |
|---|---|:---:|:---:|---|
| Registro + foto de perfil obligatoria | `#/registro` | ✅ | ⏳ | I3 (carga de imágenes), I4 (Cognito) |
| Verificación de correo | `#/confirmar` | ✅ | ⏳ | I4 (Cognito) |
| Login con usuario y contraseña | `#/login` | ✅ | ⏳ | I4 (Cognito) |
| Login con reconocimiento facial | `#/login` | ✅ | ⏳ | I4 (Rekognition `CompareFaces`) |
| Feed de amigos (fecha descendente) | `#/` | ✅ | ⏳ | I2 |
| Crear publicación (imagen + descripción) | `#/` | ✅ | ⏳ | I3 (carga + Rekognition), I2 |
| Filtros y buscador por etiqueta | `#/` | ✅ | ⏳ | I3 (etiquetas) |
| Comentarios | `#/` | ✅ | ⏳ | I2 |
| Traducción a 3 idiomas (en, fr, pt) | `#/` | ✅ | ⏳ | I3 (Translate) |
| Editar perfil (pide contraseña actual) | `#/perfil` | ✅ | ⏳ | I2, I4 (sincronizar con Cognito) |
| Usuarios y solicitudes de amistad | `#/usuarios` | ✅ | ⏳ | I2 |
| Chat en tiempo real con amigos | `#/chat` | ✅ | ⏳ | I2 (WebSocket) |
| Chatbot de la facultad | botón **?** | ✅ | ⏳ | I3 (Lex) |
| Despliegue en S3 | — | — | ⏳ | I1 (bucket), I4 (permisos IAM) |
| Capturas para el README final | — | — | ⏳ | Todo lo anterior |

✅ listo · ⏳ pendiente de los servicios de otro integrante

---

## 2. Cómo correrlo

Requisitos: Node.js 20 o superior.

```bash
cd frontend
npm install
cp .env.example .env      # en PowerShell: Copy-Item .env.example .env
npm run dev
```

Abrir `http://localhost:5173`.

**Usuario demo:** `demo` / `Demo123!` · **Código de verificación demo:** `123456`

| Comando | Uso |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run lint` | Revisión de código con ESLint |
| `npm run build` | Genera la carpeta `dist/`, que es lo que se sube a S3 |
| `npm run preview` | Sirve `dist/` localmente para probar la versión final |

---

## 3. Variables de entorno (`.env`)

| Variable | Ejemplo | Para qué sirve |
|---|---|---|
| `VITE_USE_MOCK` | `true` | `true` usa datos simulados en el navegador; `false` usa AWS |
| `VITE_API_URL` | `http://<dns-del-alb>` | Backend en EC2 detrás del balanceador, sin `/` al final |
| `VITE_UPLOAD_URL` | `https://<id>.execute-api.us-east-1.amazonaws.com/prod/upload` | API Gateway → Lambda → S3 para subir imágenes |
| `VITE_WS_URL` | `ws://<dns-del-alb>/ws` | WebSocket del chat |

Para probar contra el backend local de Node:

```bash
VITE_USE_MOCK=false
VITE_API_URL=http://127.0.0.1:3000
VITE_WS_URL=ws://127.0.0.1:3000/ws
```

> ⚠️ Vite **solo lee el `.env` al arrancar**: después de cambiarlo hay que reiniciar `npm run dev`.
> En `npm run build` los valores **quedan fijos dentro de `dist/`**, así que antes de construir la versión para S3 hay que poner las URLs reales.
> El archivo `.env` **no se sube al repo**.

---

## 4. Modo demo

Con `VITE_USE_MOCK=true` el frontend no llama a ningún servidor. Usa `src/api/mock.js`, que imita todas las rutas del contrato y guarda los datos en el `localStorage` del navegador. Sirve para:

- desarrollar y probar pantallas sin depender del backend;
- que cualquiera vea cómo funciona la app.

Datos iniciales: los usuarios `demo` (tú), `ana` (amiga), `carlos` (te envió una solicitud) y `maria`, con algunas publicaciones. En el chat, Ana responde sola.

La etiqueta **"Modo demo · reiniciar datos"** (abajo a la izquierda) devuelve todo al estado inicial.

En modo demo la traducción solo agrega `[EN]` al texto, las etiquetas de Rekognition son al azar y el login facial acepta cualquier rostro.

---

## 5. Contrato con el backend

Todas las rutas, JSON de entrada y salida y códigos de error están en **[`CONTRATO_API.md`](./CONTRATO_API.md)**. El backend de Node (Integrante 2) ya lo implementa.

Puntos que **ambos backends (Node y Python)** deben respetar, porque el balanceador alterna entre ellos:

- Errores con el formato `{ "message": "texto para el usuario" }`.
- Token con `Authorization: Bearer <token>`. Un **401** cierra la sesión en el frontend.
- Login de una cuenta sin verificar: **403** con un mensaje que contenga **"verificar"**.
- WebSocket en `/ws?token=<token>`, enviando el mensaje guardado **al destinatario y al remitente**.
- `photoUrl` e `imageUrl` deben abrirse directo en un `<img>`.

Si un endpoint cambia, solo se edita `src/api/real.js`; las pantallas no se tocan.

---

## 6. Estructura

```
frontend/
├── CONTRATO_API.md          Contrato de rutas con el equipo
├── index.html
├── vite.config.js           base: './' para que funcione desde S3
└── src/
    ├── config.js            Variables de entorno, idiomas y carpetas de S3
    ├── main.jsx / App.jsx   Entrada y rutas (HashRouter)
    ├── styles.css           Estilos (incluye la versión para celular)
    ├── api/
    │   ├── http.js          Cliente HTTP: token y manejo de errores
    │   ├── real.js          Llamadas reales a AWS (una función por endpoint)
    │   ├── mock.js          Modo demo
    │   └── index.js         Elige real o mock según VITE_USE_MOCK
    ├── context/             Sesión del usuario (AuthContext, useAuth)
    ├── hooks/
    │   └── useChatSocket.js WebSocket con reconexión automática
    ├── utils/photo.js       Redimensiona las imágenes a JPEG de 1280 px y las pasa a base64
    ├── components/          Navbar, PostCard, CreatePost, PhotoInput, WebcamCapture,
    │                        TranslatableText, ChatbotWidget, Avatar, RouteGuards
    └── pages/               Login, Register, ConfirmEmail, Feed, Profile, Users, Chat
```

### Decisiones técnicas

| Decisión | Motivo |
|---|---|
| `HashRouter` (rutas con `#/`) | S3 no redirige rutas internas a `index.html`; sin `#`, recargar `/chat` da 404 |
| `base: './'` en Vite | Los archivos se cargan con rutas relativas, funcione donde funcione el bucket |
| Imágenes en JPEG de 1280 px máximo | El base64 queda muy por debajo del límite de Lambda (6 MB) |
| La subida de imágenes va directo a API Gateway, no al backend | Así lo pide el enunciado: API Gateway + Lambda + S3 |
| Recarga del chat cada 5 s mientras hay una conversación abierta | Respaldo del WebSocket; el backend ya sincroniza las 2 EC2 con `LISTEN/NOTIFY` |
| ESLint con las reglas de React Hooks | Evita errores de dependencias en `useEffect` |

---

## 7. Despliegue en S3 (Fase 12, pendiente)

1. Poner las URLs reales en `.env` y `VITE_USE_MOCK=false`.
2. Construir la app:
   ```bash
   npm run build
   ```
3. Subir el contenido de `dist/` al bucket web:
   ```bash
   aws s3 sync dist/ s3://proyecto-web-g12 --delete
   ```
4. En el bucket:
   - activar *Static website hosting* con `index.html` como documento de índice;
   - permitir lectura pública con una *bucket policy*.
5. Agregar la URL del sitio al `CORS_ORIGIN` del backend y de API Gateway.

---

## 8. Pendientes y preguntas abiertas

**Para poder probar contra AWS:**

| # | Pendiente | Responsable |
|---|---|---|
| 1 | Corregir los errores de compilación del backend en `develop` (`users.routes.ts`, `auth.routes.ts`) y volver a integrar Cognito como implementación del `TokenVerifier`, no como reemplazo | I2 + I4 |
| 2 | Credenciales de la base de pruebas y forma de crear usuarios de prueba | I2 |
| 3 | URL de API Gateway para subir imágenes, con CORS | I3 |
| 4 | Rekognition (etiquetas), Translate y Lex conectados | I3 |
| 5 | Cómo se obtiene el token de Cognito en el login facial, que no tiene contraseña (¿`CUSTOM_AUTH`?) | I4 |
| 6 | Permisos IAM del Integrante 5 sobre el bucket web | I4 |
| 7 | DNS del balanceador, soporte de WebSocket y nombres de los buckets | I1 |
| 8 | Versión del backend en Python con el mismo contrato (EC2 No. 2) | Por definir |

**Decisiones del grupo:**

- **Nombre del bucket web:** S3 no permite mayúsculas, así que `Proyecto-Web-G12` no es un nombre válido. La propuesta es `proyecto-web-g12` y explicarlo en el manual.
- **HTTP o HTTPS:** el sitio web de S3 funciona en HTTP, y el navegador **solo permite usar la cámara en HTTPS o en localhost**.
  - **Todo en HTTP:** la app funciona, pero la foto de perfil y el login facial se hacen **subiendo un archivo**; la app ya muestra esa opción.
  - **Todo en HTTPS:** CloudFront para el frontend y certificado en el balanceador. Si el frontend está en HTTPS y el balanceador en HTTP, el navegador bloquea las llamadas.
- **`/bot/message` sin token:** el chatbot también se muestra en el login. Propuesta: que esa ruta no exija sesión.

---

## 9. Flujo de Git del frontend

- La rama `feature/frontend` existe **solo en la máquina del Integrante 5**; no se sube a GitHub.
- Al terminar cada fase: commit local → `merge` a `develop` → `push` de `develop`.
- Todos los cambios están dentro de `frontend/`, así que no generan conflictos con el backend.

| Fase | Contenido | Estado |
|---|---|:---:|
| 1 | Proyecto base React + Vite | ✅ |
| 2 | Configuración, cliente HTTP y utilidades de imagen | ✅ |
| 3 | Capa de API (real, demo y WebSocket) | ✅ |
| 4 | Sesión y componentes base | ✅ |
| 5 | Login, registro y verificación de correo | ✅ |
| 6 | Feed, publicaciones, filtros y comentarios | ✅ |
| 7 | Perfil y amistades | ✅ |
| 8 | Chat en tiempo real y chatbot | ✅ |
| 9 | Estilos, rutas y navegación | ✅ |
| 10 | Contrato de API | ✅ |
| 11 | Integración con AWS | ⏳ |
| 12 | Despliegue en S3 | ⏳ |
| 13 | Capturas para el README final | ⏳ |
| 14 | Merge final a `develop` | ⏳ |
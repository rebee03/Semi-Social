# Contrato de API — Semi-Social

Este documento define **qué rutas espera el frontend y qué JSON envía y recibe**.
Si algo aquí no encaja con su implementación, avisen al Integrante 5 **antes** de construirlo
para ajustar el contrato; así nadie tiene que rehacer trabajo en la integración.

El frontend implementa este contrato en `frontend/src/api/real.js`.

---

## 1. Reglas generales

| Tema | Regla |
|---|---|
| Formato | Todo es JSON (`Content-Type: application/json`), incluso la carga de imágenes (base64). |
| URL base | Backend: DNS del ALB (`VITE_API_URL`). Carga de imágenes: endpoint de API Gateway (`VITE_UPLOAD_URL`). |
| Autenticación | Rutas marcadas reciben `Authorization: Bearer <token>`. El token lo devuelve el login. |
| Token vencido | Responder **401**. El frontend cierra la sesión automáticamente. |
| Errores | Código HTTP adecuado + cuerpo `{ "message": "Texto en español para el usuario" }`. El frontend muestra ese `message` tal cual. |
| Fechas | Texto ISO 8601, por ejemplo `"2026-10-25T07:30:00.000Z"`. |
| IDs | Texto o número; el frontend los trata como texto. |
| CORS | Permitir el origen del bucket web y `http://localhost:5173`; métodos `GET, POST, PUT, OPTIONS`; cabeceras `Content-Type, Authorization`. Aplica al ALB **y** a API Gateway. |

### Objetos comunes

**Usuario completo** (solo para el propio usuario):
```json
{ "id": "u1", "fullName": "Ana López", "username": "ana", "email": "ana@correo.com", "dpi": "1234567890101", "photoUrl": "https://..." }
```

**Usuario público** (para mostrar a otros; nunca incluir correo, DPI ni contraseña):
```json
{ "id": "u2", "fullName": "Carlos Pérez", "username": "carlos", "photoUrl": "https://..." }
```

**Publicación**:
```json
{
  "id": "p1",
  "author": { "id": "u2", "fullName": "...", "username": "...", "photoUrl": "..." },
  "imageUrl": "https://...",
  "description": "Texto opcional",
  "labels": ["Mountain", "Nature"],
  "createdAt": "2026-10-25T07:30:00.000Z",
  "comments": [ /* Comentario */ ]
}
```

**Comentario**:
```json
{ "id": "c1", "author": { /* usuario público */ }, "content": "¡Qué buena foto!", "createdAt": "..." }
```

**Mensaje de chat**:
```json
{ "id": "m1", "from": "u1", "to": "u2", "content": "Hola", "createdAt": "..." }
```

> `photoUrl` e `imageUrl` deben poder abrirse directamente en un `<img>`: objeto público de S3 o URL prefirmada.

---

## 2. Carga de imágenes — API Gateway + Lambda (Integrante 3)

### `POST {VITE_UPLOAD_URL}` — sin token
Se usa también en el registro, cuando el usuario todavía no existe; por eso no lleva token.

Envía:
```json
{
  "fileName": "foto.jpg",
  "contentType": "image/jpeg",
  "folder": "Fotos_Perfil",
  "image": "<base64 sin el prefijo data:image/jpeg;base64,>"
}
```
`folder` es `Fotos_Perfil` o `Fotos_Publicadas`. El frontend siempre manda JPEG de 1280 px como máximo (normalmente menos de 500 KB).

Responde **200**:
```json
{ "key": "Fotos_Publicadas/uuid.jpg", "url": "https://semi1proyecto-g#.s3.amazonaws.com/Fotos_Publicadas/uuid.jpg" }
```

---

## 3. Autenticación (Integrante 4)

| Método y ruta | Envía | Responde |
|---|---|---|
| `POST /auth/register` | `{ fullName, username, email, dpi, password, profilePhotoKey, profilePhotoUrl }` | **201** `{ message }` |
| `POST /auth/confirm` | `{ username, code }` | **200** `{ message }` |
| `POST /auth/resend-code` | `{ username }` | **200** `{ message }` |
| `POST /auth/login` | `{ username, password }` | **200** `{ token, user }` (usuario completo) |
| `POST /auth/face-login` | `{ username, image }` (base64 JPEG de la cámara) | **200** `{ token, user }` |

Notas:
- **Registro:** guarda en Cognito (nombre, correo, DPI) y en RDS (contraseña con MD5). Cognito envía el código de verificación por correo.
- **Login con cuenta sin verificar:** responder **403** con un `message` que contenga la palabra **"verificar"**, por ejemplo `"Debes verificar tu correo antes de iniciar sesión"`. El frontend detecta esa palabra y lleva al usuario a la pantalla de verificación.
- **Credenciales malas o rostro no reconocido:** **401**.
- **Login facial:** comparar `image` contra la foto de perfil (`profilePhotoKey`) con Rekognition `CompareFaces`.
- **Token:** puede ser el `IdToken` de Cognito o un JWT propio; lo decide el Integrante 4. El frontend solo lo reenvía.

---

## 4. Perfil (Integrantes 2 y 4)

| Método y ruta | Envía | Responde |
|---|---|---|
| `GET /users/me` | — | **200** usuario completo |
| `PUT /users/me` | `{ fullName, dpi, currentPassword, profilePhotoKey?, profilePhotoUrl? }` | **200** usuario completo ya actualizado |

- Validar `currentPassword`; si es incorrecta, **403** `{ "message": "La contraseña actual es incorrecta" }`.
- `profilePhotoKey` y `profilePhotoUrl` solo vienen si el usuario cambió la foto.
- Sincronizar los cambios en RDS **y** en Cognito.

---

## 5. Publicaciones, comentarios y traducción (Integrantes 2 y 3)

| Método y ruta | Envía | Responde |
|---|---|---|
| `GET /posts` | — | **200** `[Publicación]` |
| `POST /posts` | `{ imageKey, imageUrl, description }` | **201** Publicación (ya con `labels`) |
| `POST /posts/:postId/comments` | `{ content }` | **201** Comentario |
| `POST /translate` | `{ text, sourceLanguage: "auto", targetLanguage }` | **200** `{ translatedText }` |

- **`GET /posts`:** publicaciones del usuario **y de sus amigos**, ordenadas por fecha descendente, con sus comentarios en orden ascendente.
- **`POST /posts`:** la imagen ya está en S3 (sección 2). El backend llama a Rekognition `DetectLabels` con `imageKey` y guarda las etiquetas. `description` puede venir vacía.
- **`targetLanguage`:** `en`, `fr`, `pt` o `es`. Se usa para descripciones y comentarios.

---

## 6. Usuarios y amistades (Integrante 2)

| Método y ruta | Envía | Responde |
|---|---|---|
|  `GET /users?scope=non-friends` | — | **200** `[usuario público + requestStatus]` |
|  `GET /friends` | — | **200** `[usuario público]` |
|  `GET /friends/requests` | — | **200** `[{ id, from: usuario público, createdAt }]` |
|  `POST /friends/requests` | `{ toUserId }` | **201** `{ id, status: "pending" }` |
|  `PUT /friends/requests/:requestId` | `{ action: "accept" }` o `{ action: "reject" }` | **200** `{ id, status: "accepted" \| "rejected" }` |

- **`GET /users?scope=non-friends`:** todos los usuarios verificados, excepto el propio usuario y sus amigos. Cada uno lleva `requestStatus`:
  - `"none"`: no hay solicitud
  - `"sent"`: yo le envié solicitud
  - `"received"`: él me envió solicitud
- **`GET /friends/requests`:** solo las solicitudes **pendientes recibidas** por el usuario.
- Si ya existe una solicitud pendiente o ya son amigos, responder **400** con `message`.

---

## 7. Chat (Integrante 2)

### HTTP: historial y respaldo

| Método y ruta | Envía | Responde |
|---|---|---|
|  `GET /chat/:friendId/messages` | — | **200** `[Mensaje]` en orden ascendente |
|  `POST /chat/:friendId/messages` | `{ content }` | **201** Mensaje |

Si no son amigos, responder **403**.

### WebSocket: tiempo real
- URL: `VITE_WS_URL?token=<token>`, por ejemplo `ws://<alb>/ws?token=...`. El navegador no puede mandar cabeceras en un WebSocket, por eso el token va en la URL.
- **Cliente → servidor:** `{ "type": "message", "to": "u2", "content": "Hola" }`
- **Servidor → cliente:** `{ "type": "message", "message": { /* Mensaje guardado */ } }`
  - Enviarlo **al destinatario y también al remitente**: el remitente solo pinta su mensaje cuando el servidor se lo confirma.
- **Validar amistad** antes de guardar y reenviar.

> Con 2 instancias EC2 detrás del ALB, los dos amigos pueden quedar conectados a instancias distintas. El frontend recarga el historial por HTTP cada 5 segundos como respaldo, así que los mensajes llegan aunque el WebSocket no los reenvíe entre instancias.

---

## 8. Chatbot — Amazon Lex (Integrante 3)

| Método y ruta | Envía | Responde |
|---|---|---|
|  `POST /bot/message` | `{ text, sessionId }` | **200** `{ messages: ["respuesta 1", "..."] }` |

El backend o una Lambda llama a Lex `RecognizeText` con `sessionId` y devuelve los textos de `messages[].content`.

---

## 9. Resumen por integrante

| Integrante | Rutas |
|---|---|
| 2: Backend | `/users/me`, `/posts`, `/posts/:id/comments`, `/users`, `/friends/*`, `/chat/*`, WebSocket |
| 3: Serverless/IA | Carga de imágenes (API Gateway), etiquetas de Rekognition en `POST /posts`, `/translate`, `/bot/message` |
| 4: Identidad | `/auth/*`, validación del token, sincronización Cognito ↔ RDS en `PUT /users/me` |

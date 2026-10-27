/**
 * Implementación REAL de la API. Cada función corresponde a un endpoint de CONTRATO_API.md.
 * Si el equipo cambia una ruta, solo se toca este archivo.
 *
 * - Backend Node en EC2 (VITE_API_URL): auth, perfil, publicaciones, amistades y chat.
 * - API Gateway + Lambda (Integrante 3): carga de imágenes con etiquetas de Rekognition
 *   (VITE_UPLOAD_URL), traducción (VITE_TRANSLATE_URL) y chatbot Lex (VITE_BOT_URL).
 */
import { request } from './http';
import { config, S3_FOLDERS } from '../config';

function requireUrl(url, name) {
  if (!url) throw new Error(`Falta configurar ${name} en el .env.`);
  return url;
}

// Nombre único para que dos imágenes con el mismo nombre no se sobrescriban en S3
function uniqueFileName() {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${Date.now()}-${rand}.jpg`;
}

// ---------- Carga de imágenes (API Gateway -> Lambda -> S3 + Rekognition) ----------
export async function uploadImage(photo, folder) {
  const data = await request('', {
    method: 'POST',
    base: requireUrl(config.uploadUrl, 'VITE_UPLOAD_URL'),
    auth: false,
    body: {
      fileName: uniqueFileName(),
      contentType: photo.contentType,
      folder,
      image: photo.base64,
    },
  });
  if (!data?.url || !data?.key) throw new Error('La carga de la imagen no devolvió url y key.');
  return { key: data.key, url: data.url, labels: Array.isArray(data.labels) ? data.labels : [] };
}

// ---------- Autenticación ----------
export async function register({ fullName, username, email, dpi, password, photo }) {
  const img = await uploadImage(photo, S3_FOLDERS.profile);
  return request('/auth/register', {
    method: 'POST',
    auth: false,
    body: { fullName, username, email, dpi, password, profilePhotoKey: img.key, profilePhotoUrl: img.url },
  });
}

export const confirmEmail = ({ username, code }) =>
  request('/auth/confirm', { method: 'POST', auth: false, body: { username, code } });

export const resendCode = ({ username }) =>
  request('/auth/resend-code', { method: 'POST', auth: false, body: { username } });

export const login = ({ username, password }) =>
  request('/auth/login', { method: 'POST', auth: false, body: { username, password } });

export const faceLogin = ({ username, photo }) =>
  request('/auth/face-login', { method: 'POST', auth: false, body: { username, image: photo.base64 } });

// ---------- Perfil ----------
export const me = () => request('/users/me');

export async function updateProfile({ fullName, dpi, photo, currentPassword }) {
  const body = { fullName, dpi, currentPassword };
  if (photo) {
    const img = await uploadImage(photo, S3_FOLDERS.profile);
    body.profilePhotoKey = img.key;
    body.profilePhotoUrl = img.url;
  }
  return request('/users/me', { method: 'PUT', body });
}

// ---------- Publicaciones ----------
export const getFeed = () => request('/posts');

export async function createPost({ photo, description }) {
  const img = await uploadImage(photo, S3_FOLDERS.posts);
  // El backend acepta máximo 10 etiquetas
  const labels = [...new Set(img.labels)].slice(0, 10);
  return request('/posts', {
    method: 'POST',
    body: { imageKey: img.key, imageUrl: img.url, description: description || '', labels },
  });
}

export const addComment = (postId, content) =>
  request(`/posts/${encodeURIComponent(postId)}/comments`, { method: 'POST', body: { content } });

// Amazon Translate vía API Gateway -> { translatedText }
export const translateText = (text, targetLanguage) =>
  request('', {
    method: 'POST',
    base: requireUrl(config.translateUrl, 'VITE_TRANSLATE_URL'),
    auth: false,
    body: { text, targetLanguage },
  });

// ---------- Usuarios y amistades ----------
export const getUsers = () => request('/users?scope=non-friends');
export const getFriends = () => request('/friends');
export const getFriendRequests = () => request('/friends/requests');

export const sendFriendRequest = (toUserId) =>
  request('/friends/requests', { method: 'POST', body: { toUserId } });

export const respondFriendRequest = (requestId, action) =>
  request(`/friends/requests/${encodeURIComponent(requestId)}`, { method: 'PUT', body: { action } });

// ---------- Chat (historial y respaldo HTTP; el tiempo real va por WebSocket) ----------
export const getMessages = (friendId) => request(`/chat/${encodeURIComponent(friendId)}/messages`);

export const sendMessage = (friendId, content) =>
  request(`/chat/${encodeURIComponent(friendId)}/messages`, { method: 'POST', body: { content } });

// ---------- Chatbot (Amazon Lex vía API Gateway, público) ----------
export async function sendBotMessage(text, sessionId) {
  const data = await request('', {
    method: 'POST',
    base: requireUrl(config.botUrl, 'VITE_BOT_URL'),
    auth: false,
    body: { message: text, sessionId },
  });
  // La Lambda responde { reply }; el widget espera { messages: [...] }
  return { messages: data?.reply ? [data.reply] : [] };
}

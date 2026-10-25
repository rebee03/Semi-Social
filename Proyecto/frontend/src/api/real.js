/**
 * Implementación REAL de la API. Cada función corresponde a un endpoint de CONTRATO_API.md.
 * Si el equipo cambia una ruta, solo se toca este archivo.
 *
 * Autenticación: por ahora todo pasa por el backend (/auth/*). Si el Integrante 4 decide
 * llamar Cognito directamente desde el navegador, solo se reemplazan register, confirmEmail,
 * resendCode y login aquí; el resto de la app no cambia.
 */
import { request } from './http';
import { config, S3_FOLDERS } from '../config';

// ---------- Carga de imágenes (API Gateway -> Lambda -> S3) ----------
export async function uploadImage(photo, folder) {
  if (!config.uploadUrl) throw new Error('Falta configurar VITE_UPLOAD_URL (API Gateway).');
  return request('', {
    method: 'POST',
    base: config.uploadUrl,
    auth: false,
    body: {
      fileName: photo.fileName,
      contentType: photo.contentType,
      folder,
      image: photo.base64,
    },
  }); // -> { key, url }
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
  return request('/posts', {
    method: 'POST',
    body: { imageKey: img.key, imageUrl: img.url, description: description || '' },
  });
}

export const addComment = (postId, content) =>
  request(`/posts/${encodeURIComponent(postId)}/comments`, { method: 'POST', body: { content } });

export const translateText = (text, targetLanguage) =>
  request('/translate', { method: 'POST', body: { text, sourceLanguage: 'auto', targetLanguage } });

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

// ---------- Chatbot (Amazon Lex vía backend o Lambda) ----------
export const sendBotMessage = (text, sessionId) =>
  request('/bot/message', { method: 'POST', body: { text, sessionId } });

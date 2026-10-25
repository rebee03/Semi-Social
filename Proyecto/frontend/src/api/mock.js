/**
 * Implementación SIMULADA (VITE_USE_MOCK=true). Misma interfaz que real.js.
 * Guarda los datos en localStorage para poder probar todo el flujo sin backend.
 * Usuario demo: demo / Demo123!   ·   Código de verificación: 123456
 */
import { tokenStore } from './http';

const KEY = 'ss_mock_db_v1';
const wait = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const uid = (p) => p + Math.random().toString(36).slice(2, 10);

function placeholder(bg, text) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='520'><rect width='100%' height='100%' fill='${bg}'/><text x='50%' y='50%' font-family='sans-serif' font-size='48' fill='white' text-anchor='middle' dominant-baseline='middle'>${text}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function avatar(bg, letter) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><rect width='100%' height='100%' fill='${bg}'/><text x='50%' y='54%' font-family='sans-serif' font-size='96' font-weight='700' fill='white' text-anchor='middle' dominant-baseline='middle'>${letter}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function seed() {
  const now = Date.now();
  const h = 3600e3;
  return {
    users: [
      { id: 'u1', username: 'demo', password: 'Demo123!', fullName: 'Usuario Demo', email: 'demo@correo.com', dpi: '1234567890101', photoUrl: avatar('#4338ca', 'D'), confirmed: true },
      { id: 'u2', username: 'ana', password: 'Demo123!', fullName: 'Ana López', email: 'ana@correo.com', dpi: '2234567890101', photoUrl: avatar('#0f766e', 'A'), confirmed: true },
      { id: 'u3', username: 'carlos', password: 'Demo123!', fullName: 'Carlos Pérez', email: 'carlos@correo.com', dpi: '3234567890101', photoUrl: avatar('#b45309', 'C'), confirmed: true },
      { id: 'u4', username: 'maria', password: 'Demo123!', fullName: 'María García', email: 'maria@correo.com', dpi: '4234567890101', photoUrl: avatar('#be123c', 'M'), confirmed: true },
    ],
    friendships: [['u1', 'u2']],
    requests: [{ id: 'r1', from: 'u3', to: 'u1', status: 'pending', createdAt: now - 2 * h }],
    posts: [
      { id: 'p1', authorId: 'u2', imageUrl: placeholder('#15803d', 'Volcán'), description: 'Un día subiendo el volcán de Pacaya', labels: ['Mountain', 'Nature', 'Outdoors', 'Volcano'], createdAt: now - 1 * h,
        comments: [{ id: 'c1', authorId: 'u1', content: '¡Qué buena vista!', createdAt: now - 0.5 * h }] },
      { id: 'p2', authorId: 'u1', imageUrl: placeholder('#7c3aed', 'Mascota'), description: 'Mi perro después del baño', labels: ['Dog', 'Pet', 'Animal'], createdAt: now - 5 * h, comments: [] },
      { id: 'p3', authorId: 'u2', imageUrl: placeholder('#0369a1', 'Playa'), description: 'Fin de semana en Monterrico', labels: ['Beach', 'Nature', 'Sea'], createdAt: now - 26 * h, comments: [] },
      { id: 'p4', authorId: 'u3', imageUrl: placeholder('#a16207', 'Privada'), description: 'No debería verse: Carlos aún no es amigo', labels: ['Food'], createdAt: now - 2 * h, comments: [] },
    ],
    messages: [{ id: 'm1', from: 'u2', to: 'u1', content: '¡Hola! ¿Cómo va el frontend del proyecto?', createdAt: now - 10 * 60e3 }],
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignorar */ }
  return seed();
}
let db = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* cuota llena: se queda en memoria */ }
}
export function resetMock() { db = seed(); save(); }

function fail(message, status = 400) {
  const e = new Error(message);
  e.status = status;
  throw e;
}
function requireUser() {
  const t = tokenStore.get();
  const id = t && t.startsWith('mock-token-') ? t.slice('mock-token-'.length) : null;
  const u = db.users.find((x) => x.id === id);
  if (!u) {
    tokenStore.clear();
    window.dispatchEvent(new Event('ss:unauthorized'));
    fail('Sesión expirada', 401);
  }
  return u;
}
const publicUser = (u) => ({ id: u.id, fullName: u.fullName, username: u.username, photoUrl: u.photoUrl });
const fullUser = (u) => ({ ...publicUser(u), email: u.email, dpi: u.dpi });
const byId = (id) => db.users.find((u) => u.id === id);
const areFriends = (a, b) => db.friendships.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
const session = (u) => ({ token: 'mock-token-' + u.id, user: fullUser(u) });

function mapPost(p) {
  return {
    id: p.id,
    author: publicUser(byId(p.authorId)),
    imageUrl: p.imageUrl,
    description: p.description,
    labels: p.labels,
    createdAt: new Date(p.createdAt).toISOString(),
    comments: p.comments.map((c) => ({ id: c.id, author: publicUser(byId(c.authorId)), content: c.content, createdAt: new Date(c.createdAt).toISOString() })),
  };
}
const mapMsg = (m) => ({ ...m, createdAt: new Date(m.createdAt).toISOString() });

// ---------- Autenticación ----------
export async function register({ fullName, username, email, dpi, password, photo }) {
  await wait(600);
  if (db.users.some((u) => u.username === username)) fail('El nombre de usuario ya existe');
  if (db.users.some((u) => u.email === email)) fail('El correo ya está registrado');
  db.users.push({ id: uid('u'), username, password, fullName, email, dpi, photoUrl: photo.dataUrl, confirmed: false });
  save();
  return { message: 'Usuario registrado. Revisa tu correo para el código de verificación (demo: 123456).' };
}

export async function confirmEmail({ username, code }) {
  await wait();
  const u = db.users.find((x) => x.username === username);
  if (!u) fail('Usuario no encontrado', 404);
  if (code.trim() !== '123456') fail('Código incorrecto');
  u.confirmed = true;
  save();
  return { message: 'Correo verificado' };
}

export async function resendCode() {
  await wait();
  return { message: 'Código reenviado (demo: 123456)' };
}

export async function login({ username, password }) {
  await wait();
  const u = db.users.find((x) => x.username === username);
  if (!u || u.password !== password) fail('Usuario o contraseña incorrectos', 401);
  if (!u.confirmed) fail('Debes verificar tu correo antes de iniciar sesión', 403);
  return session(u);
}

export async function faceLogin({ username }) {
  await wait(1000);
  const u = db.users.find((x) => x.username === username);
  if (!u) fail('No se reconoció el rostro', 401);
  if (!u.confirmed) fail('Debes verificar tu correo antes de iniciar sesión', 403);
  return session(u);
}

// ---------- Perfil ----------
export async function me() {
  await wait(100);
  return fullUser(requireUser());
}

export async function updateProfile({ fullName, dpi, photo, currentPassword }) {
  await wait(500);
  const u = requireUser();
  if (currentPassword !== u.password) fail('La contraseña actual es incorrecta', 403);
  u.fullName = fullName;
  u.dpi = dpi;
  if (photo) u.photoUrl = photo.dataUrl;
  save();
  return fullUser(u);
}

// ---------- Publicaciones ----------
export async function getFeed() {
  await wait();
  const u = requireUser();
  return db.posts
    .filter((p) => p.authorId === u.id || areFriends(p.authorId, u.id))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(mapPost);
}

const LABEL_POOL = ['Person', 'Nature', 'Food', 'Animal', 'City', 'Car', 'Sky', 'Building', 'Plant', 'Text', 'Computer', 'Smile'];

export async function createPost({ photo, description }) {
  await wait(900);
  const u = requireUser();
  const labels = [...LABEL_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
  const post = { id: uid('p'), authorId: u.id, imageUrl: photo.dataUrl, description: description || '', labels, createdAt: Date.now(), comments: [] };
  db.posts.push(post);
  save();
  return mapPost(post);
}

export async function addComment(postId, content) {
  await wait();
  const u = requireUser();
  const p = db.posts.find((x) => x.id === postId);
  if (!p) fail('Publicación no encontrada', 404);
  const c = { id: uid('c'), authorId: u.id, content, createdAt: Date.now() };
  p.comments.push(c);
  save();
  return { id: c.id, author: publicUser(u), content, createdAt: new Date(c.createdAt).toISOString() };
}

export async function translateText(text, targetLanguage) {
  await wait(500);
  return { translatedText: `[${targetLanguage.toUpperCase()}] ${text}` };
}

// ---------- Usuarios y amistades ----------
export async function getUsers() {
  await wait();
  const u = requireUser();
  return db.users
    .filter((x) => x.id !== u.id && x.confirmed && !areFriends(x.id, u.id))
    .map((x) => {
      const sent = db.requests.find((r) => r.status === 'pending' && r.from === u.id && r.to === x.id);
      const received = db.requests.find((r) => r.status === 'pending' && r.from === x.id && r.to === u.id);
      return { ...publicUser(x), requestStatus: sent ? 'sent' : received ? 'received' : 'none' };
    });
}

export async function getFriends() {
  await wait();
  const u = requireUser();
  return db.users.filter((x) => areFriends(x.id, u.id)).map(publicUser);
}

export async function getFriendRequests() {
  await wait(150);
  const u = requireUser();
  return db.requests
    .filter((r) => r.status === 'pending' && r.to === u.id)
    .map((r) => ({ id: r.id, from: publicUser(byId(r.from)), createdAt: new Date(r.createdAt).toISOString() }));
}

export async function sendFriendRequest(toUserId) {
  await wait();
  const u = requireUser();
  if (areFriends(u.id, toUserId)) fail('Ya son amigos');
  if (db.requests.some((r) => r.status === 'pending' && ((r.from === u.id && r.to === toUserId) || (r.from === toUserId && r.to === u.id)))) {
    fail('Ya existe una solicitud pendiente');
  }
  const r = { id: uid('r'), from: u.id, to: toUserId, status: 'pending', createdAt: Date.now() };
  db.requests.push(r);
  save();
  return { id: r.id, status: 'pending' };
}

export async function respondFriendRequest(requestId, action) {
  await wait();
  const u = requireUser();
  const r = db.requests.find((x) => x.id === requestId && x.to === u.id);
  if (!r) fail('Solicitud no encontrada', 404);
  r.status = action === 'accept' ? 'accepted' : 'rejected';
  if (action === 'accept') db.friendships.push([r.from, r.to]);
  save();
  return { id: r.id, status: r.status };
}

// ---------- Chat ----------
const listeners = new Set();
export function subscribeChat(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const emit = (m) => listeners.forEach((fn) => fn(mapMsg(m)));

export async function getMessages(friendId) {
  await wait(150);
  const u = requireUser();
  return db.messages
    .filter((m) => (m.from === u.id && m.to === friendId) || (m.from === friendId && m.to === u.id))
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(mapMsg);
}

const REPLIES = ['¡Dale!', 'Jaja, sí', 'Ahorita lo reviso', '¿Ya probaste el balanceador?', 'Perfecto 👍'];

export async function sendMessage(friendId, content) {
  await wait(100);
  const u = requireUser();
  if (!areFriends(u.id, friendId)) fail('Solo puedes chatear con tus amigos', 403);
  const msg = { id: uid('m'), from: u.id, to: friendId, content, createdAt: Date.now() };
  db.messages.push(msg);
  save();
  emit(msg);
  // Respuesta simulada del amigo para probar la recepción en tiempo real
  setTimeout(() => {
    const reply = { id: uid('m'), from: friendId, to: u.id, content: REPLIES[Math.floor(Math.random() * REPLIES.length)], createdAt: Date.now() };
    db.messages.push(reply);
    save();
    emit(reply);
  }, 1500);
  return mapMsg(msg);
}

// ---------- Chatbot ----------
const BOT_RULES = [
  [/horario|hora|abre|cierra/i, 'Respuesta de ejemplo: aquí Lex devolverá los horarios de la Facultad de Ingeniería que configure el Integrante 3.'],
  [/inscrip|asign/i, 'Respuesta de ejemplo: aquí irá la información sobre inscripción y asignación de cursos.'],
  [/contact|correo|tel/i, 'Respuesta de ejemplo: aquí irán los datos de contacto de la facultad.'],
  [/hola|buenas|hey/i, '¡Hola! Pregúntame por horarios, inscripción o contacto de la facultad.'],
];

export async function sendBotMessage(text) {
  await wait(600);
  const hit = BOT_RULES.find(([re]) => re.test(text));
  return { messages: [hit ? hit[1] : 'No entendí la pregunta (modo demo). Prueba con "horarios" o "inscripción".'] };
}

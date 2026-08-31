// src/services/authService.js
//
// Servicio de autenticación. Habla con el backend (Node o Python, según
// VITE_API_URL) usando FormData para poder mandar la foto de perfil como
// archivo real, sin convertir a Base64.
//
// IMPORTANTE: el backend NO devuelve token. Solo confirma credenciales y
// responde el objeto `user`. La "sesión" en este proyecto es simplemente
// guardar ese `user` en localStorage y mandar su `id` como header
// `x-user-id` en cada petición que lo requiera (perfil, playlist).

const API_URL = import.meta.env.VITE_API_URL;

/**
 * Intenta parsear la respuesta como JSON y, si el backend respondió con
 * error (4xx/5xx), lanza un Error con el mensaje que mandó el backend
 * (campo `error`) para que los componentes lo muestren tal cual.
 */
async function handleResponse(response) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    // El backend a veces no manda body en ciertos errores; seguimos con data = null
  }

  if (!response.ok) {
    const message = data?.error || `Error ${response.status}: ${response.statusText}`;
    throw new Error(message);
  }

  return data;
}

/**
 * Inicia sesión.
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ user: object }>}
 */
export async function loginUser({ email, password }) {
  const response = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await handleResponse(response);
  // data = { message, user }
  return { user: data.user };
}

/**
 * Registra un usuario nuevo.
 * @param {{ fullName: string, email: string, password: string, confirmPassword: string, profilePhoto: File }} params
 * @returns {Promise<{ user: object }>}
 */
export async function registerUser({ fullName, email, password, confirmPassword, profilePhoto }) {
  const formData = new FormData();
  // OJO: el backend espera "nombre", no "fullName"
  formData.append("nombre", fullName);
  formData.append("email", email);
  formData.append("password", password);
  formData.append("confirmPassword", confirmPassword);

  if (profilePhoto) {
    // El campo debe llamarse "foto_perfil" (así lo espera multer en Node
    // y request.files en Flask)
    formData.append("foto_perfil", profilePhoto);
  }

  const response = await fetch(`${API_URL}/register`, {
    method: "POST",
    // NO pongas Content-Type manualmente: el navegador arma el boundary
    // correcto de multipart/form-data automáticamente.
    body: formData,
  });

  const data = await handleResponse(response);
  // data = { message, user }
  return { user: data.user };
}

/**
 * Guarda el usuario logueado en localStorage.
 */
export function saveSession(user) {
  localStorage.setItem("cc_user", JSON.stringify(user));
}

/**
 * Lee el usuario actual desde localStorage, o null si no hay sesión.
 */
export function getCurrentUser() {
  const raw = localStorage.getItem("cc_user");
  return raw ? JSON.parse(raw) : null;
}

/**
 * Cierra sesión.
 */
export function logout() {
  localStorage.removeItem("cc_user");
}
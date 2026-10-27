import { config } from '../config';

const TOKEN_KEY = 'ss_token';

export const tokenStore = {
  get() {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set(token) {
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* sin storage */ }
  },
  clear() {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* sin storage */ }
  },
};

/**
 * Cliente HTTP único. Todas las llamadas al backend (ALB) y a API Gateway pasan por aquí.
 * - Agrega Authorization: Bearer <token> si hay sesión.
 * - Convierte errores en Error con .status y .message legibles.
 */
export async function request(path, { method = 'GET', body, base = config.apiUrl, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = tokenStore.get();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(base + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('No se pudo conectar con el servidor. Revisa la URL del balanceador o API Gateway y CORS.');
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = { message: text }; }
  }

  if (!res.ok) {
    // Sesión vencida: cerramos sesión de forma global
    if (res.status === 401 && auth && token) {
      tokenStore.clear();
      window.dispatchEvent(new Event('ss:unauthorized'));
    }
    const err = new Error(data?.message || data?.error || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}
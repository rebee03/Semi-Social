// Cambia esto por la URL (o DNS) de tu Application Load Balancer,
// idealmente léelo de una variable de entorno de Vite / CRA.
// Vite:  import.meta.env.VITE_API_URL
// CRA:   process.env.REACT_APP_API_URL
export const API_BASE_URL =
  import.meta.env?.VITE_API_URL || "http://TU-LOAD-BALANCER-DNS";

/**
 * Registra un usuario nuevo.
 * NOTA: el hash MD5 de la contraseña lo hace el backend (Node/Python),
 * el frontend nunca debe encargarse de "encriptar" contraseñas.
 * @param {{fullName:string, email:string, password:string, profilePhoto?: File}} data
 */
export async function registerUser({ fullName, email, password, profilePhoto }) {
  const formData = new FormData();
  formData.append("fullName", fullName);
  formData.append("email", email);
  formData.append("password", password);
  if (profilePhoto) formData.append("profilePhoto", profilePhoto);

  const res = await fetch(`${API_BASE_URL}/register`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "No se pudo completar el registro.");
  }

  return res.json();
}

/**
 * Autentica un usuario existente.
 * @param {{email:string, password:string}} data
 */
export async function loginUser({ email, password }) {
  const res = await fetch(`${API_BASE_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || "Correo o contraseña incorrectos.");
  }

  return res.json();
}

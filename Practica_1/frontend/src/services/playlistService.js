// src/services/playlistService.js
//
// Llamadas relacionadas a la lista de reproducción del usuario.
// Igual que en authService, el backend identifica al usuario vía el
// header `x-user-id` (no hay token).

import { getCurrentUser } from "./authService";

const API_URL = import.meta.env.VITE_API_URL;

async function handleResponse(response) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    // sin body en la respuesta, seguimos con data = null
  }

  if (!response.ok) {
    const message = data?.error || `Error ${response.status}: ${response.statusText}`;
    throw new Error(message);
  }

  return data;
}

/**
 * Obtiene la lista de reproducción del usuario logueado.
 * @returns {Promise<Array>} arreglo de películas
 */
export async function getPlaylist() {
  const currentUser = getCurrentUser();
  if (!currentUser?.id) {
    throw new Error("No hay una sesión activa.");
  }

  const response = await fetch(`${API_URL}/playlist`, {
    method: "GET",
    headers: {
      "x-user-id": currentUser.id,
    },
  });

  return handleResponse(response);
}
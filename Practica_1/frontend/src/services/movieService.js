import { getCurrentUser } from "./authService";

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export async function getMovies() {
  const response = await fetch(`${API_URL}/movies`);
  if (!response.ok) throw new Error('Error al cargar la cartelera');
  return response.json();
}

export async function addToPlaylist(movieId) {
  const user = getCurrentUser();
  if (!user) throw new Error("Debes iniciar sesión");

  const response = await fetch(`${API_URL}/playlist`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-user-id": user.id 
    },
    body: JSON.stringify({ movieId })
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Error al agregar a la lista');
  return data;
}

export async function getUserPlaylist() {
  const user = getCurrentUser();
  if (!user) throw new Error("Debes iniciar sesión");

  const response = await fetch(`${API_URL}/playlist`, {
    headers: { "x-user-id": user.id }
  });
  if (!response.ok) throw new Error('Error al cargar tu lista');
  return response.json();
}

export async function removeFromPlaylist(movieId) {
  const user = getCurrentUser();
  const response = await fetch(`${API_URL}/playlist?movieId=${movieId}`, {
    method: "DELETE",
    headers: { "x-user-id": user.id }
  });
  if (!response.ok) throw new Error('Error al eliminar de la lista');
  return response.json();
}
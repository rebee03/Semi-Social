import { getCurrentUser } from "./authService";

const API_URL = import.meta.env.VITE_API_URL;

async function handleResponse(response) {
  let data = null;
  try {
    data = await response.json();
  } catch {
    // sin body en la respuesta
  }
  if (!response.ok) {
    const message = data?.error || `Error ${response.status}: ${response.statusText}`;
    throw new Error(message);
  }
  return data;
}

export async function createMovie({ title, director, releaseYear, contentUrl, status, poster }) {
  const formData = new FormData();
  formData.append("title", title);
  formData.append("director", director);
  formData.append("release_year", releaseYear);
  formData.append("content_url", contentUrl);
  formData.append("status", status);
  if (poster) formData.append("poster", poster);

  const response = await fetch(`${API_URL}/movies`, { method: "POST", body: formData });
  const data = await handleResponse(response);
  return data.movie;
}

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
    headers: { "Content-Type": "application/json", "x-user-id": user.id },
    body: JSON.stringify({ movieId })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Error al agregar a la lista');
  return data;
}

export async function getUserPlaylist() {
  const user = getCurrentUser();
  if (!user) throw new Error("Debes iniciar sesión");
  const response = await fetch(`${API_URL}/playlist`, { headers: { "x-user-id": user.id } });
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
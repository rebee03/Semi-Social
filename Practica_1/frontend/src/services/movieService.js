// src/services/movieService.js
//
// Llamadas relacionadas al catálogo de películas. La creación (POST) la
// usa únicamente el panel de admin quemado (ver ADMIN_EMAIL en
// src/constants/admin.js).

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
 * Crea una película nueva en el catálogo.
 * @param {{ title: string, director: string, releaseYear: number, contentUrl: string, status: "DISPONIBLE"|"PROXIMO_ESTRENO", poster: File }} params
 */
export async function createMovie({ title, director, releaseYear, contentUrl, status, poster }) {
  const formData = new FormData();
  formData.append("title", title);
  formData.append("director", director);
  formData.append("release_year", releaseYear);
  formData.append("content_url", contentUrl);
  formData.append("status", status);

  if (poster) {
    // El backend espera el campo "poster" (multer en Node / request.files en Flask)
    formData.append("poster", poster);
  }

  const response = await fetch(`${API_URL}/movies`, {
    method: "POST",
    body: formData,
  });

  const data = await handleResponse(response);
  return data.movie;
}
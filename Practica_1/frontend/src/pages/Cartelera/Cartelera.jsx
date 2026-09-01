// src/pages/Cartelera/Cartelera.jsx
import { useEffect, useState } from "react";
import { getMovies, addToPlaylist } from "../../services/movieService";
import "./Cartelera.css";

export default function Cartelera() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMovies()
      .then((data) => setMovies(data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const handlePlay = (contentUrl) => {
    // Redirige al usuario a la URL de YouTube
    window.open(contentUrl, "_blank");
  };

  const handleAddToList = async (movieId) => {
    try {
      const response = await addToPlaylist(movieId);
      alert(response.message); // Notificación solicitada en el enunciado
    } catch (error) {
      alert(error.message);
    }
  };

  if (loading) return <div className="cartelera-loading">Cargando catálogo...</div>;

  return (
    <div className="cartelera-page">
      <header className="cartelera-hero">
        <div className="cartelera-hero__content">
          <h1>CloudCinema Originals</h1>
          <p>Explora los estrenos más recientes y tus clásicos favoritos.</p>
        </div>
      </header>

      <section className="cartelera-container">
        <h2 className="cartelera-section-title">Nuevos Lanzamientos</h2>
        <div className="cartelera-grid">
          {movies.map((movie) => {
            const isAvailable = movie.status.toUpperCase() === "DISPONIBLE";

            return (
              <div key={movie.id} className="movie-card">
                <img src={movie.poster_url} alt={movie.title} className="movie-poster" />
                <div className="movie-overlay">
                  <h3>{movie.title}</h3>
                  <p>{movie.release_year} • {movie.director}</p>
                  
                  {isAvailable ? (
                    <div className="movie-actions">
                      <button 
                        className="movie-play-btn" 
                        onClick={() => handlePlay(movie.content_url)}
                      >
                        Reproducir
                      </button>
                      <button 
                        className="movie-add-btn" 
                        onClick={() => handleAddToList(movie.id)}
                      >
                        + Mi Lista
                      </button>
                    </div>
                  ) : (
                    <div className="movie-coming-soon">Próximo Estreno</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
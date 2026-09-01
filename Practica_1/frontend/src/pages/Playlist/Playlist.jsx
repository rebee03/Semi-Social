// src/pages/Playlist/Playlist.jsx
import { useEffect, useState } from "react";
import { getUserPlaylist, removeFromPlaylist } from "../../services/movieService";
import "../Cartelera/Cartelera.css";
import "./Playlist.css";

export default function Playlist() {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cargarLista();
  }, []);

  const cargarLista = async () => {
    try {
      const data = await getUserPlaylist();
      setMovies(data);
    } catch (error) {
      console.error("Error al cargar la lista:", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePlay = (url) => {
    window.open(url, "_blank");
  };

  const handleRemove = async (movieId) => {
    try {
      await removeFromPlaylist(movieId);
      // Filtramos la película eliminada para que desaparezca de la pantalla sin recargar la página
      setMovies(movies.filter((movie) => movie.id !== movieId));
    } catch (error) {
      alert(error.message);
    }
  };

  if (loading) return <div className="cartelera-loading">Cargando tu colección...</div>;

  return (
    <div className="cartelera-page">
      <section className="cartelera-container" style={{ paddingTop: '100px' }}>
        <h2 className="playlist-title">Mi Lista de Reproducción</h2>
        
        {movies.length === 0 ? (
          <p className="empty-list-message">
            Aún no has agregado películas a tu lista.
          </p>
        ) : (
          <div className="cartelera-grid">
            {movies.map((movie) => (
              <div key={movie.id} className="movie-card">
                <img src={movie.poster_url} alt={movie.title} className="movie-poster" />
                <div className="movie-overlay">
                  <h3>{movie.title}</h3>
                  <p>{movie.release_year} • {movie.director}</p>
                  
                  <div className="movie-actions">
                    <button 
                      className="movie-play-btn" 
                      onClick={() => handlePlay(movie.content_url)}
                    >
                      Reproducir
                    </button>
                    <button 
                      className="movie-add-btn" 
                      onClick={() => handleRemove(movie.id)}
                    >
                      Quitar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}